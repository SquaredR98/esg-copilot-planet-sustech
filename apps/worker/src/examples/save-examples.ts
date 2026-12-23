/**
 * What: the database side of a generation run.
 *   clearOldGenerated: a new run replaces earlier generated examples that
 *     nobody approved; returns the questions that stay (approved, edited
 *     or uploaded ones), so the new run never asks them again
 *   saveExamples: inserts the new rows and recounts the version
 * Called by: generate-examples.ts.
 *
 * Example (real, org01 v3): clearOldGenerated keeps 'What was the total
 *   electricity consumed across both plants in FY2025-26?' (approved);
 *   saveExamples(39 rows) -> exampleCount 40.
 */
import { and, eq, sql } from 'drizzle-orm';
import { normaliseQuestion } from '@esg/shared';
import { datasetVersion, db, trainingExample } from '@esg/shared/db';
import type { ExampleRow } from './context.js';

const ex = trainingExample;

export async function clearOldGenerated(versionId: string) {
  await db()
    .delete(ex)
    .where(
      and(
        eq(ex.datasetVersionId, versionId),
        eq(ex.origin, 'generated'),
        sql`${ex.status} <> 'approved'`,
      ),
    );
  const kept = await db()
    .select({ question: ex.question })
    .from(ex)
    .where(eq(ex.datasetVersionId, versionId));
  return new Set(kept.map((r) => normaliseQuestion(r.question)));
}

export async function saveExamples(versionId: string, rows: ExampleRow[]) {
  if (rows.length) await db().insert(ex).values(rows);
  const [{ n }] = (await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(ex)
    .where(eq(ex.datasetVersionId, versionId))) as [{ n: number }];
  await db()
    .update(datasetVersion)
    .set({ exampleCount: n })
    .where(eq(datasetVersion.id, versionId));
}
