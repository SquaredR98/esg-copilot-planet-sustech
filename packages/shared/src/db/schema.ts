/**
 * The database tables, one file per area (schema/*.ts). Every customer-owned
 * table carries customer_id, and every query filters on it.
 *
 *   people.ts    customer, app_user
 *   data.ts      dataset -> dataset_version -> source_file -> passage
 *   training.ts  training_example, training_job, model_version, test_run
 *   chat.ts      conversation -> message -> answer_source, feedback
 *   audit.ts     audit_log (append-only)
 *   limits.ts    rate_limit_hit (request counters shared by API copies)
 *
 * Create / update the tables: `pnpm db:push` (drizzle-kit reads this file).
 * The job queue is pg-boss, which creates its own tables (schema "pgboss").
 */
export * from './schema/audit.js';
export * from './schema/chat.js';
export * from './schema/data.js';
export * from './schema/limits.js';
export * from './schema/people.js';
export * from './schema/training.js';
