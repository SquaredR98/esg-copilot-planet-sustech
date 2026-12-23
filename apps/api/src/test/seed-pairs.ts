/**
 * What: a second org01 dataset whose only version holds the energy note
 *   AND the finance memo, for the pair-upload tests: they add examples
 *   here, so the counts other test files check never change.
 * Called by: seed-test-db.ts.
 */
import * as s from '@esg/shared/db';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import * as f from './fixtures.js';

type Db = PostgresJsDatabase<typeof s.schema>;

export async function seedPairs(db: Db) {
  await db.insert(s.dataset).values({
    id: 'ds_t_org01_pairs',
    customerId: 'org01',
    name: 'Pairs upload tests',
  });
  await db.insert(s.datasetVersion).values({
    id: f.PAIRS_VERSION,
    datasetId: 'ds_t_org01_pairs',
    customerId: 'org01',
    version: 1,
    fileIds: [f.ORG01_FILE, f.FINANCE_FILE],
    status: 'ready',
  });
}
