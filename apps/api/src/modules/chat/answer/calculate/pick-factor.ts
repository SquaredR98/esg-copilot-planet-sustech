/**
 * What: picks the emission factor row for a calculation from the
 *   organisation's own factor table (emission_factors.csv rows).
 *   Rules, as the Emission Factor Selection Policy says: exact region,
 *   else GLOBAL; the asked year, else the latest earlier year ("latest
 *   available year"); no year asked and several years -> 'ambiguous'
 *   (chat asks which year instead of guessing).
 * Called by: calc-answer.ts. Tested in parse-calc.test.ts.
 *
 * Examples (real org01 table):
 *   GRID_ELEC, year 2025 -> the row with 0.71 (row 3)
 *   DIESEL, year 2026 -> no 2026 row -> 2025 row, 2.68
 *   GRID_ELEC, no year -> 'ambiguous' (2024: 0.72 and 2025: 0.71)
 */
import { type Factor, factorFromFields } from '@esg/shared';
import type { Hit } from '@esg/shared/db';
import type { CalcRequest } from './parse-calc.js';
import { rowFields } from './calc.repository.js';

export type Picked = { factor: Factor; hit: Hit };

export const toFactor = (hit: Hit): Factor =>
  factorFromFields(
    rowFields(hit.passage.text),
    hit.file.fileName,
    Number(hit.passage.rows),
  );

export function pickFactor(
  hits: Hit[],
  req: CalcRequest,
): Picked | 'ambiguous' | null {
  let c = hits
    .map((hit) => ({ factor: toFactor(hit), hit }))
    .filter((x) => x.factor.factorCode === req.code);
  if (req.region) {
    const exact = c.filter((x) => x.factor.region === req.region);
    c = exact.length ? exact : c.filter((x) => x.factor.region === 'GLOBAL');
  }
  if (req.year == null) {
    if (new Set(c.map((x) => x.factor.year)).size > 1) return 'ambiguous';
    return c[0] ?? null;
  }
  const earlier = c
    .filter((x) => x.factor.year <= req.year!)
    .sort((a, b) => b.factor.year - a.factor.year);
  return earlier[0] ?? null;
}
