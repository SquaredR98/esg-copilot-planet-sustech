/**
 * Node background worker (app machine): ingest, example generation, evaluation.
 * Training is handled by the Python trainer on the GPU PC
 * (training/trainer.py).
 */
import { PgBoss } from 'pg-boss';
import { env, QUEUES } from '@esg/shared';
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
    const summary = await ingestFile(job!.data.fileId);
    console.log('ingested', job!.data.fileId, summary);
    // TODO: write summary into the dataset_version (pages, passages, masked
    // counts, warnings) and mark it ready
    return summary;
  },
);

await boss.work(QUEUES.generateExamples, async () => {
  throw new Error(
    'TODO Day 2: generate Q&A examples (src/examples/generate.ts)',
  );
});

await boss.work(QUEUES.evaluate, async () => {
  throw new Error('TODO Day 2: run the test set (src/eval/run.ts)');
});

console.log('worker started');
