/**
 * What: READ-ONLY page of the activity log (written by modules/audit).
 * Called by: activity.service.ts.
 * Calls: Drizzle (tables audit_log, app_user).
 *
 * Example (real, 23 Dec 2026):
 *   listActivity('org01', { limit: 2 }) -> [
 *     { id: 210, action: 'example.edit', target: 'ex_b65cdd60087f',
 *       detail: {}, userEmail: 'admin@org01.test', createdAt },
 *     { id: 209, … } ]
 *   listActivity('org01', { limit: 2, before: 209 }) -> events 208, 207
 */
import { and, desc, eq, lt } from 'drizzle-orm';
import { appUser, auditLog, db } from '@esg/shared/db';
import type { ActivityQuery } from './admin.schemas.js';

export function listActivity(customerId: string, q: ActivityQuery) {
  return db()
    .select({
      id: auditLog.id,
      action: auditLog.action,
      target: auditLog.target,
      detail: auditLog.detail,
      createdAt: auditLog.createdAt,
      userEmail: appUser.email,
    })
    .from(auditLog)
    .leftJoin(appUser, eq(appUser.id, auditLog.userId))
    .where(
      and(
        eq(auditLog.customerId, customerId),
        q.before ? lt(auditLog.id, q.before) : undefined,
      ),
    )
    .orderBy(desc(auditLog.id))
    .limit(q.limit);
}
