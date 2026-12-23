/**
 * What: the table rows a calculation reads, with the SAME tenant + access
 *   filter as search (visiblePassages): an organisation only ever
 *   calculates with its own factor table and its own facility data.
 * Called by: calc-answer.ts.
 * Calls: Drizzle.
 *
 * Examples (real, org01 analyst):
 *   factorRows(p) -> 5 hits, e.g. 'factor_code: GRID_ELEC; region: IN;
 *     year: 2025; value: 0.71; unit: kgCO2e/kWh; …' (emission_factors.csv)
 *   facilityRows(p) -> 3 hits ('facility_code: FAC-PUNE; name: Pune
 *     Plant; city: Pune; …')
 *   facilityMonthRows(p, 'FAC-PUNE') -> its 12 month rows
 *   monthRow(p, 'FAC-PUNE', '2025-04') -> 'facility_code: FAC-PUNE;
 *     month: 2025-04; electricity_kwh: 621960; diesel_litres: 5660; …'
 *   org02 (no factor table uploaded) -> factorRows -> []
 */
import { and, eq, like, sql } from 'drizzle-orm';
import type { Principal } from '../../../../common/principal.js';
import {
  db,
  type Hit,
  passage,
  sourceFile,
  visiblePassages,
} from '@esg/shared/db';

function rowsLike(p: Principal, pattern: string): Promise<Hit[]> {
  return db()
    .select({ passage, file: sourceFile, score: sql<number>`1` })
    .from(passage)
    .innerJoin(sourceFile, eq(sourceFile.id, passage.fileId))
    .where(
      and(
        visiblePassages(p),
        eq(sourceFile.deleted, false),
        like(passage.text, pattern),
      ),
    )
    .limit(200);
}

export const factorRows = (p: Principal) => rowsLike(p, 'factor_code: %');

export const facilityRows = (p: Principal) =>
  rowsLike(p, 'facility_code: %; name: %');

/** Every month row of one facility (for totals over a period). */
export const facilityMonthRows = (p: Principal, code: string) =>
  rowsLike(p, `facility_code: ${code}; month: %`);

export async function monthRow(p: Principal, code: string, month: string) {
  const [row] = await rowsLike(p, `facility_code: ${code}; month: ${month};%`);
  return row;
}

/** 'a: 1; b: x' -> { a: '1', b: 'x' } (the row text the ingest writes). */
export function rowFields(text: string): Record<string, string> {
  return Object.fromEntries(
    text.split('; ').map((f) => {
      const i = f.indexOf(': ');
      return [f.slice(0, i).trim(), f.slice(i + 2).trim()];
    }),
  );
}
