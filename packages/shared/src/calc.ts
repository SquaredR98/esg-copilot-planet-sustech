/**
 * Rule 2: code does the maths. The LLM may explain these results but never
 * produces a number. decimal.js avoids float surprises (0.1 + 0.2 !== 0.3).
 *
 * Factors come from data/samples/emission_factors.csv (the starter folder's
 * file, EXAMPLE values). Each factor keeps its CSV row, so an answer can
 * cite it like any other source: 'emission_factors.csv row 3'.
 * Example (real, starter question Q07): Pune, April 2025, 621,960 kWh:
 *   computeEmissions(621960, 'kWh', lookupFactor('GRID_ELEC', 'IN', 2025))
 *   -> tCo2e '441.592', formula '621960 kWh x 0.71 kgCO2e/kWh = …'
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Decimal } from 'decimal.js';

export const DEFAULT_FACTORS_CSV = fileURLToPath(
  new URL('../../../data/samples/emission_factors.csv', import.meta.url),
);

export interface Factor {
  factorCode: string;
  region: string;
  year: number;
  value: Decimal;
  unit: string; // e.g. kgCO2e/kWh
  method: string; // 'location' for grid electricity, '' for fuels
  publisher: string; // e.g. 'CEA CO2 Baseline Database'
  file: string; // 'emission_factors.csv'
  row: number; // CSV row as a spreadsheet shows it (header = row 1)
}

export class FactorNotFound extends Error {}
export class UnitMismatch extends Error {}

/** activity unit alias -> [canonical unit, multiplier to canonical] */
const UNITS: Record<string, [string, number]> = {
  kwh: ['kWh', 1],
  mwh: ['kWh', 1_000],
  gwh: ['kWh', 1_000_000],
  l: ['litre', 1],
  litre: ['litre', 1],
  liter: ['litre', 1],
  litres: ['litre', 1],
  liters: ['litre', 1],
  kl: ['litre', 1_000],
  kilolitre: ['litre', 1_000],
};

/** 'a,"b, c",d' -> ['a', 'b, c', 'd'] (quoted fields may hold commas) */
export function splitCsvLine(line: string): string[] {
  return [...line.matchAll(/(?:^|,)(?:"([^"]*)"|([^,]*))/g)].map((m) =>
    (m[1] ?? m[2] ?? '').trim(),
  );
}

export function parseFactorsCsv(
  csv: string,
  file = 'emission_factors.csv',
): Factor[] {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  const cols = splitCsvLine(header!);
  return lines.flatMap((line, i) => {
    if (!line.trim()) return [];
    const cells = splitCsvLine(line);
    const r = Object.fromEntries(cols.map((c, j) => [c, cells[j] ?? '']));
    return [factorFromFields(r, file, i + 2)];
  });
}

/**
 * One factor from its named fields: a CSV line (above), or a factor row
 * the ingest stored as 'factor_code: GRID_ELEC; region: IN; …' (chat's
 * calculator reads those, so it uses the organisation's uploaded table).
 */
export function factorFromFields(
  r: Record<string, string | undefined>,
  file: string,
  row: number,
): Factor {
  return {
    factorCode: (r.factor_code ?? '').toUpperCase(),
    region: (r.region ?? '').toUpperCase(),
    year: Number(r.year),
    value: new Decimal(r.value ?? 0),
    unit: r.unit ?? '',
    method: r.method ?? '',
    publisher: r.source_publisher ?? '',
    file,
    row,
  };
}

export function loadFactors(path = DEFAULT_FACTORS_CSV): Factor[] {
  return parseFactorsCsv(readFileSync(path, 'utf8'));
}

/**
 * Exact match on code; region falls back to GLOBAL; year must match if given.
 * Throws instead of guessing — the chat turns that into a clarifying question.
 */
export function lookupFactor(
  code: string,
  region: string | null,
  year: number | null,
  factors: Factor[],
): Factor {
  let c = factors.filter((f) => f.factorCode === code.toUpperCase());
  if (year != null) c = c.filter((f) => f.year === year);
  if (region) {
    const exact = c.filter((f) => f.region === region.toUpperCase());
    c = exact.length ? exact : c.filter((f) => f.region === 'GLOBAL');
  }
  if (c.length === 0)
    throw new FactorNotFound(
      `No factor for ${code} region=${region} year=${year}`,
    );
  if (c.length > 1)
    throw new FactorNotFound(
      `Ambiguous: ${c.length} factors match; specify region and year`,
    );
  return c[0]!;
}

export function computeEmissions(
  amount: Decimal.Value,
  unit: string,
  factor: Factor,
) {
  const amt = new Decimal(amount);
  if (amt.isNegative())
    throw new RangeError('Activity amount cannot be negative');
  const u = UNITS[unit.trim().toLowerCase()];
  if (!u) throw new UnitMismatch(`Unknown unit '${unit}'`);
  const [canon, mult] = u;
  const factorUnit = factor.unit.split('/')[1] ?? '';
  if (canon.toLowerCase() !== factorUnit.toLowerCase()) {
    throw new UnitMismatch(
      `Activity in ${canon} but factor is per ${factorUnit}`,
    );
  }
  const qty = amt.times(mult);
  const kg = qty.times(factor.value);
  return {
    inputs: { amount: amt.toString(), unit, normalised: `${qty} ${canon}` },
    factor: { ...factor, value: factor.value.toString() },
    kgCo2e: kg.toString(),
    tCo2e: kg.div(1000).toFixed(3),
    formula: `${qty} ${canon} x ${factor.value} ${factor.unit} = ${kg} kgCO2e`,
  };
}

export function percentChange(
  oldV: Decimal.Value,
  newV: Decimal.Value,
): string {
  const o = new Decimal(oldV);
  if (o.isZero()) throw new RangeError('Baseline is zero');
  return new Decimal(newV).minus(o).div(o).times(100).toFixed(2);
}

/** Exact sum of numbers written as text: ['621960', '598000.5'] ->
 *  '1219960.5'. Used for yearly totals of facility rows. */
export function sumValues(values: Decimal.Value[]): string {
  return values.reduce<Decimal>((s, v) => s.plus(v), new Decimal(0)).toString();
}
