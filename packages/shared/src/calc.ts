/**
 * Rule 2: code does the maths. The LLM may explain these results but never produces a number.
 * decimal.js avoids float surprises (0.1 + 0.2 !== 0.3).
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
  sourceFile: string;
  loc: string;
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

export function parseFactorsCsv(csv: string): Factor[] {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  const cols = header!.split(',');
  return lines.filter(Boolean).map((line) => {
    const r = Object.fromEntries(
      line.split(',').map((v, i) => [cols[i], v.trim()]),
    );
    return {
      factorCode: r.factor_code!.toUpperCase(),
      region: r.region!.toUpperCase(),
      year: Number(r.year),
      value: new Decimal(r.value!),
      unit: r.unit!,
      sourceFile: r.source_file!,
      loc: r.loc!,
    };
  });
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
