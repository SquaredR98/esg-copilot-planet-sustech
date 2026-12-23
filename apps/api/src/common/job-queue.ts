/**
 * What: the background job queue (pg-boss, stored in Postgres: no Redis).
 *   The API puts jobs in; apps/worker takes them out and does the slow work.
 * Called by: services that start slow work: data (read an uploaded file),
 *   examples (generate examples).
 * Calls: pg-boss.
 *
 * Example:
 *   const boss = await queue();
 *   await boss.send('ingest', { fileId: 'f_908e…', datasetId: 'ds_61d7…' },
 *     { singletonKey: 'ingest:f_908e…' })
 *   -> job id '3729c407-…'; the worker log then shows
 *      ingested f_908e… { pages: 1, passages: 1,
 *        masked: { EMAIL: 1, PHONE: 1 } }
 *
 * Why pg-boss: retries with backoff, a dead-letter queue for jobs that keep
 * failing, and singleton keys (the same job is never queued twice).
 */
import { PgBoss } from 'pg-boss';
import { env, QUEUES } from '@esg/shared';

let boss: PgBoss | undefined;

export async function queue(): Promise<PgBoss> {
  if (!boss) {
    boss = new PgBoss(env().DATABASE_URL);
    await boss.start();
    for (const name of Object.values(QUEUES)) {
      await boss.createQueue(`${name}-dead`);
      await boss.createQueue(name, {
        retryLimit: 3,
        retryBackoff: true,
        deadLetter: `${name}-dead`,
      });
    }
  }
  return boss;
}
