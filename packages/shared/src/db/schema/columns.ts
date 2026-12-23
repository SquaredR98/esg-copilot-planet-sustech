/**
 * What: column helpers every table uses.
 *   id('ds')    -> a new id like 'ds_61d74b93d4af' (prefix + 12 hex)
 *   createdAt() -> timestamptz, set by Postgres when the row is inserted
 *   EMBED_DIM   -> 768, the length of a nomic-embed-text vector
 */
import { randomUUID } from 'node:crypto';
import { timestamp } from 'drizzle-orm/pg-core';

export const EMBED_DIM = Number(process.env.EMBED_DIM ?? 768);
export const id = (prefix: string) => () =>
  `${prefix}_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
export const createdAt = () =>
  timestamp('created_at', { withTimezone: true }).defaultNow().notNull();
