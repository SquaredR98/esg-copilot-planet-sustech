/**
 * What: a rate-limit store in Postgres (table rate_limit_hit), so every API
 *   copy counts the same requests. express-rate-limit calls increment()
 *   once per request and replies 429 when totalHits passes the limit.
 * Called by: rate-limit.ts (when RATE_LIMIT_STORE=postgres, the default).
 * Calls: Drizzle (one SQL statement per request).
 *
 * Example (1-minute window, key 'user:u_8c1d…'):
 *   increment -> { totalHits: 1, resetTime: <now + 60 s> }   first request
 *   increment -> { totalHits: 2, resetTime: <same> }         same minute,
 *                                         from ANY API copy
 *   after resetTime: increment -> { totalHits: 1, resetTime: <new> }
 *
 * The upsert is one atomic statement: two copies counting the same key at
 * the same moment both land (no lost hits, no race).
 */
import { db, rateLimitHit } from '@esg/shared/db';
import { eq, lt, sql } from 'drizzle-orm';
import type { ClientRateLimitInfo, Options, Store } from 'express-rate-limit';

const CLEAN_EVERY = 500; // requests between deleting expired counters

export class PgRateStore implements Store {
  windowMs = 60_000;
  localKeys = false; // a database: keys are shared by every copy
  private count = 0;

  constructor(public prefix: string) {}

  init(options: Options) {
    this.windowMs = options.windowMs;
  }

  async increment(key: string): Promise<ClientRateLimitInfo> {
    if (++this.count % CLEAN_EVERY === 0) void this.removeExpired();
    const t = rateLimitHit;
    const fresh = sql`${t.resetAt} <= now()`;
    const [row] = await db()
      .insert(t)
      .values({
        key: this.prefix + key,
        hits: 1,
        resetAt: sql`now() + ${this.windowMs} * interval '1 millisecond'`,
      })
      .onConflictDoUpdate({
        target: t.key,
        set: {
          hits: sql`case when ${fresh} then 1 else ${t.hits} + 1 end`,
          resetAt: sql`case when ${fresh}
            then now() + ${this.windowMs} * interval '1 millisecond'
            else ${t.resetAt} end`,
        },
      })
      .returning({ hits: t.hits, resetAt: t.resetAt });
    return { totalHits: row!.hits, resetTime: row!.resetAt };
  }

  async decrement(key: string) {
    await db()
      .update(rateLimitHit)
      .set({ hits: sql`greatest(${rateLimitHit.hits} - 1, 0)` })
      .where(eq(rateLimitHit.key, this.prefix + key));
  }

  async resetKey(key: string) {
    await db()
      .delete(rateLimitHit)
      .where(eq(rateLimitHit.key, this.prefix + key));
  }

  /** Counters whose minute ended long ago: nobody is using them. */
  private async removeExpired() {
    await db()
      .delete(rateLimitHit)
      .where(lt(rateLimitHit.resetAt, sql`now() - interval '1 hour'`))
      .catch(() => undefined); // tidying only; never fail a request
  }
}
