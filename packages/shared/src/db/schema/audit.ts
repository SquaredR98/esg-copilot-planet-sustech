/**
 * What: the activity log shown on Admin > Activity log.
 *
 * Real actions: login, login_failed, file.upload, file.delete,
 *   example.edit, model.publish (detail.overrideReason when forced).
 */
import { index, jsonb, pgTable, serial, text } from 'drizzle-orm/pg-core';
import { createdAt } from './columns.js';

/**
 * Append-only: the app never UPDATEs or DELETEs here (enforce with a DB role in
 * production).
 */
export const auditLog = pgTable(
  'audit_log',
  {
    id: serial('id').primaryKey(),
    customerId: text('customer_id').notNull(),
    userId: text('user_id'),
    action: text('action').notNull(),
    target: text('target'),
    detail: jsonb('detail')
      .$type<Record<string, unknown>>()
      .default({})
      .notNull(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.customerId, t.createdAt)],
);
