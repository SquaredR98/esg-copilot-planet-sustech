/**
 * What: SQL for "can this version be trained?": how many examples the
 *   trainer will use, and how many GPU hours the organisation has left.
 * Called by: estimate.service.ts, start-training.service.ts.
 * Calls: Drizzle.
 *
 * Example (org01 v3 = dsv_dd2bf7f8d093):
 *   countTrainable('dsv_dd2b…') -> 35   (40 examples: 5 are in the test
 *     split, 0 removed)
 *   findQuota('org01') -> { hours: 5, used: 0 }
 */
import { and, eq, isNotNull, sql } from 'drizzle-orm';
import { customer, db, trainingExample } from '@esg/shared/db';

const ex = trainingExample;

/** Exactly what training/trainer.py exports: train split, not removed. */
export async function countTrainable(datasetVersionId: string) {
  const [row] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(ex)
    .where(
      and(
        eq(ex.datasetVersionId, datasetVersionId),
        eq(ex.split, 'train'),
        sql`${ex.status} <> 'removed'`,
        isNotNull(ex.prompt),
        isNotNull(ex.target),
      ),
    );
  return row?.n ?? 0;
}

export async function findQuota(customerId: string) {
  const [row] = await db()
    .select({ hours: customer.gpuHoursQuota, used: customer.gpuHoursUsed })
    .from(customer)
    .where(eq(customer.id, customerId));
  return row ?? { hours: 0, used: 0 };
}
