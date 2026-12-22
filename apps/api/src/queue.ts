/**
 * pg-boss: a job queue stored in Postgres (no Redis). Gives retries with
 * backoff, dead-letter queues and singleton keys (an identical retried request
 * is not queued twice).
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
