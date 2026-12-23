/**
 * What: SQL for the activity log (table audit_log). Insert only: the app
 *   never updates or deletes these rows (append-only).
 * Called by: audit.service.ts.
 * Calls: Drizzle (database).
 *
 * Example row written:
 *   { customerId: 'org01', userId: 'u_3a53d5f3a867', action: 'login',
 *     target: null, detail: { ip: '127.0.0.1', requestId: 'req_21c617b5' } }
 */
import { auditLog, db } from '@esg/shared/db';

export type AuditRow = typeof auditLog.$inferInsert;

export async function insertAuditRow(row: AuditRow): Promise<void> {
  await db().insert(auditLog).values(row);
}
