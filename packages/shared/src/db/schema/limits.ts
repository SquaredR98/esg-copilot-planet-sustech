/**
 * What: request counters for the API's rate limits, shared by every API
 *   copy (in memory, each copy would count on its own: 10 copies would let
 *   a user make 10x the limit).
 * Used by: apps/api/src/middleware/pg-rate-store.ts.
 *
 * Real rows (23 Dec 2026, after the analyst signed in and made 4 calls):
 *   key 'login:127.0.0.1'         hits 1   reset_at 20:01:44 IST
 *   key 'user:u_52d33871fbe8'     hits 4   reset_at 20:01:44 IST
 *   key 'customer:org01'          hits 4   reset_at 20:01:44 IST
 * One row per key, reused every minute; expired rows are deleted now and
 *   then by the store.
 */
import { integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

export const rateLimitHit = pgTable('rate_limit_hit', {
  key: text('key').primaryKey(),
  hits: integer('hits').notNull(),
  resetAt: timestamp('reset_at', { withTimezone: true }).notNull(),
});
