/**
 * What: SQL for training jobs (table training_job). Every query takes
 *   customerId.
 * Called by: jobs.service.ts, start-training.service.ts.
 * Calls: Drizzle.
 *
 * A job's life: queued (row inserted here) -> running (training/trainer.py
 *   on the GPU PC picks it up; there is no queue message, it polls this
 *   table) -> done / failed, or cancelled (cancelJob below; the trainer
 *   sees it within 2 s and stops without publishing).
 *
 * Example (shape only: no job had run yet on 23 Dec 2026):
 *   listJobs('org01') -> [{ id, status: 'running', preset: 'quick',
 *     progress: 0..1, version: 3, model: null until it publishes }, …]
 *   findJobByKey('org02', <org01's key>) -> undefined (keys are per org)
 */
import { and, desc, eq, inArray } from 'drizzle-orm';
import { datasetVersion, db, modelVersion, trainingJob } from '@esg/shared/db';

const job = trainingJob;
const ACTIVE = ['queued', 'running'] as const;

export function listJobs(customerId: string) {
  return db()
    .select({
      id: job.id,
      status: job.status,
      preset: job.preset,
      progress: job.progress,
      costUsd: job.costUsd,
      gpu: job.gpu,
      startedAt: job.startedAt,
      finishedAt: job.finishedAt,
      createdAt: job.createdAt,
      version: datasetVersion.version,
      model: modelVersion.id,
    })
    .from(job)
    .innerJoin(datasetVersion, eq(datasetVersion.id, job.datasetVersionId))
    .leftJoin(modelVersion, eq(modelVersion.jobId, job.id))
    .where(eq(job.customerId, customerId))
    .orderBy(desc(job.createdAt))
    .limit(50);
}

export async function findJob(id: string, customerId: string) {
  const [row] = await db()
    .select()
    .from(job)
    .where(and(eq(job.id, id), eq(job.customerId, customerId)));
  return row;
}

export async function findJobByKey(customerId: string, key: string) {
  const [row] = await db()
    .select()
    .from(job)
    .where(and(eq(job.customerId, customerId), eq(job.idempotencyKey, key)));
  return row;
}

/** The organisation's queued or running job, if any (max one at a time). */
export async function findActiveJob(customerId: string) {
  const [row] = await db()
    .select({ id: job.id })
    .from(job)
    .where(and(eq(job.customerId, customerId), inArray(job.status, ACTIVE)));
  return row;
}

export async function insertJob(values: typeof job.$inferInsert) {
  const [row] = await db().insert(job).values(values).returning();
  return row!;
}

/** Only a queued/running job can be cancelled. True if one was. */
export async function cancelJob(id: string, customerId: string) {
  const rows = await db()
    .update(job)
    .set({ status: 'cancelled' })
    .where(
      and(
        eq(job.id, id),
        eq(job.customerId, customerId),
        inArray(job.status, ACTIVE),
      ),
    )
    .returning({ id: job.id });
  return rows.length > 0;
}
