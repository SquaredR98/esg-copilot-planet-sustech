/**
 * What: SQL for test runs (table test_run) and the model / user rows a
 *   run needs.
 * Called by: run-tests.service.ts, test-worker.ts, evaluation.controller.ts.
 * Calls: Drizzle.
 *
 * Example: modelsWithoutRun('3f9c2a1b7d4e') -> ['org01-esg-v3'] (a new
 *   draft the test set has not seen yet; 'base' too until it has a run)
 */
import { and, desc, eq, inArray, notExists } from 'drizzle-orm';
import {
  appUser,
  db,
  modelVersion,
  testRun,
  trainingJob,
} from '@esg/shared/db';

export async function findModel(id: string) {
  const [row] = await db()
    .select()
    .from(modelVersion)
    .where(eq(modelVersion.id, id));
  return row;
}

export function findUsers(emails: string[]) {
  return db().select().from(appUser).where(inArray(appUser.email, emails));
}

export async function saveRun(row: typeof testRun.$inferInsert) {
  const [run] = await db().insert(testRun).values(row).returning();
  await db()
    .update(modelVersion)
    .set({ scores: row.scores })
    .where(eq(modelVersion.id, row.modelVersionId));
  return run!;
}

export function listRuns(modelId: string) {
  return db()
    .select()
    .from(testRun)
    .where(eq(testRun.modelVersionId, modelId))
    .orderBy(desc(testRun.createdAt))
    .limit(10);
}

/** Draft / published models with no run on this test set version yet. */
export async function modelsWithoutRun(testSetVersion: string) {
  const rows = await db()
    .select({ id: modelVersion.id })
    .from(modelVersion)
    .where(
      and(
        inArray(modelVersion.status, ['draft', 'published']),
        notExists(
          db()
            .select({ id: testRun.id })
            .from(testRun)
            .where(
              and(
                eq(testRun.modelVersionId, modelVersion.id),
                eq(testRun.testSetVersion, testSetVersion),
              ),
            ),
        ),
      ),
    )
    .orderBy(modelVersion.createdAt);
  return rows.map((r) => r.id);
}

/** True while any training job is queued or running (the GPU is busy). */
export async function isTraining() {
  const rows = await db()
    .select({ id: trainingJob.id })
    .from(trainingJob)
    .where(inArray(trainingJob.status, ['queued', 'running']))
    .limit(1);
  return rows.length > 0;
}
