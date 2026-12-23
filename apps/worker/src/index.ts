/**
 * Node background worker (app machine): ingest, example generation, evaluation.
 * Training is handled by the Python trainer on the GPU PC
 * (training/trainer.py).
 */
import { PgBoss } from 'pg-boss';
import { eq, sql } from 'drizzle-orm';
import { env, QUEUES } from '@esg/shared';
import {
  datasetVersion,
  db,
  refreshVersions,
  sourceFile,
} from '@esg/shared/db';
import { generateExamples, type GenerateJob } from './examples/generate.js';
import { ingestFile } from './ingest/ingest.js';

const boss = new PgBoss(env().DATABASE_URL);
boss.on('error', (e) => console.error('pg-boss error', e));
await boss.start();
for (const name of Object.values(QUEUES)) {
  await boss.createQueue(`${name}-dead`);
  await boss.createQueue(name, {
    retryLimit: 3,
    retryBackoff: true,
    deadLetter: `${name}-dead`,
  });
}

await boss.work<{ fileId: string; datasetId: string }>(
  QUEUES.ingest,
  async ([job]) => {
    const { fileId } = job!.data;
    try {
      const summary = await ingestFile(fileId);
      console.log('ingested', fileId, summary);
      return summary;
    } catch (e) {
      // Shown on the Data page. pg-boss retries; a later success sets ready.
      await db()
        .update(sourceFile)
        .set({
          status: 'failed',
          summary: { error: publicError(e) },
        })
        .where(eq(sourceFile.id, fileId));
      throw e;
    } finally {
      await refreshVersions(fileId); // versions holding this file recount
    }
  },
);

await boss.work<GenerateJob>(QUEUES.generateExamples, async ([job]) => {
  const data = job!.data;
  try {
    const r = await generateExamples(data);
    console.log('examples', data.datasetVersionId, r);
    return r;
  } catch (e) {
    // Shown on the Examples page instead of a spinner that never ends.
    await db()
      .update(datasetVersion)
      .set({
        generation: sql`coalesce(${datasetVersion.generation}, '{}'::jsonb) ||
          ${JSON.stringify({ state: 'failed', error: publicError(e) })}::jsonb`,
      })
      .where(eq(datasetVersion.id, data.datasetVersionId));
    throw e;
  }
});

await boss.work(QUEUES.evaluate, async () => {
  throw new Error('TODO Day 2: run the test set (src/eval/run.ts)');
});

console.log('worker started');

/** Error text for the Data page: no server paths, kept short. */
function publicError(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  return msg.replace(/\S*\/\S+/g, '<path>').slice(0, 300);
}
