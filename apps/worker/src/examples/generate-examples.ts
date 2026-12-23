/**
 * What: one "Generate examples" run for a dataset version (see index.ts).
 * Called by: worker index.ts (queue 'generate-examples').
 *
 * Example (real, org01 v3, 23 Dec): generateExamples({ datasetVersionId:
 *   'dsv_dd2bf7f8d093', count: 40, includeLibrary: true })
 *   -> asks 28 qa + 8 not_found + 4 refuse
 *   -> { kept: 39, dropped: { 'no usable fact': 1,
 *        'answer also in another file': 1 } }
 */
import { eq } from 'drizzle-orm';
import { TRAINABLE_GROUPS } from '@esg/shared';
import { datasetVersion, db } from '@esg/shared/db';
import type { GenContext } from './context.js';
import { makeNotFound } from './make-not-found.js';
import { makeQa } from './make-qa.js';
import { makeRefuse } from './make-refuse.js';
import { passagePool } from './passage-pool.js';
import { startProgress } from './progress.js';
import { clearOldGenerated, saveExamples } from './save-examples.js';

export type GenerateJob = {
  datasetVersionId: string;
  count: number; // 20, 40 or 80
  includeLibrary: boolean;
};

/** 70% qa, 20% not_found, the rest refuse. 40 -> 28 / 8 / 4. */
export const splitCount = (count: number) => {
  const qa = Math.round(count * 0.7);
  const notFound = Math.round(count * 0.2);
  return { qa, notFound, refuse: count - qa - notFound };
};

export async function generateExamples(job: GenerateJob) {
  const [version] = await db()
    .select()
    .from(datasetVersion)
    .where(eq(datasetVersion.id, job.datasetVersionId));
  if (!version) throw new Error(`version ${job.datasetVersionId} not found`);
  const progress = startProgress(version.id, job.count);
  await progress.save();
  const ctx: GenContext = {
    version,
    scope: { customerId: version.customerId, accessGroups: TRAINABLE_GROUPS },
    progress,
    seen: await clearOldGenerated(version.id),
  };
  const n = splitCount(job.count);
  const pool = await passagePool(
    version.fileIds,
    version.customerId,
    job.includeLibrary,
  );
  const qa = await makeQa(ctx, pool, n.qa);
  const notFound = await makeNotFound(ctx, qa.made.slice(0, n.notFound));
  const refuse = await makeRefuse(ctx, n.refuse);
  await saveExamples(version.id, [...qa.rows, ...notFound, ...refuse]);
  await progress.finish();
  return { kept: progress.g.kept, dropped: progress.g.dropped };
}
