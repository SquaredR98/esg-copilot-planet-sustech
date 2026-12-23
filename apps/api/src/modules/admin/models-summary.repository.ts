/**
 * What: READ-ONLY training and model numbers for the Admin overview.
 * Called by: overview.service.ts.
 * Calls: Drizzle (tables training_job, model_version).
 *
 * Example (org01, 23 Dec 2026, before the first run):
 *   trainingSummary('org01') -> { total: 0, running: 0, costUsd: 0 }
 *   liveModelId('org01') -> null   (chat uses the shared base model)
 */
import { and, desc, eq, sql } from 'drizzle-orm';
import { db, modelVersion, trainingJob } from '@esg/shared/db';

export async function trainingSummary(customerId: string) {
  const [row] = await db()
    .select({
      total: sql<number>`count(*)::int`,
      running: sql<number>`count(*) filter
        (where ${trainingJob.status} in ('queued','running'))::int`,
      costUsd: sql<number>`coalesce(sum(${trainingJob.costUsd}), 0)`,
    })
    .from(trainingJob)
    .where(eq(trainingJob.customerId, customerId));
  return row ?? { total: 0, running: 0, costUsd: 0 };
}

/** The organisation's own published model, if it has one. */
export async function liveModelId(customerId: string) {
  const [row] = await db()
    .select({ id: modelVersion.id })
    .from(modelVersion)
    .where(
      and(
        eq(modelVersion.customerId, customerId),
        eq(modelVersion.status, 'published'),
      ),
    )
    .orderBy(desc(modelVersion.publishedAt))
    .limit(1);
  return row?.id ?? null;
}
