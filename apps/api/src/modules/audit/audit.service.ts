/**
 * What: records "who did what" in the activity log (Admin > Activity log).
 * Called by: any module's service: auth (login), data (upload, delete),
 *   examples (generate, edit), training (start, cancel), models (publish).
 * Calls: audit.repository.ts.
 *
 * Example:
 *   await recordEvent({ customerId: 'org01', userId: 'u_3a53…',
 *     action: 'file.delete', target: 'f_908e9356ce0d',
 *     detail: { fileName: 'org01-energy-note.md', retiredVersions: [1] } })
 *
 * Actions in use: login, login_failed, file.upload, file.delete,
 *   examples.generate, examples.approve_all, example.edit, training.start,
 *   training.cancel.
 */
import { insertAuditRow } from './audit.repository.js';

export interface AuditEvent {
  customerId: string;
  userId: string | null;
  action: string;
  target?: string;
  detail?: Record<string, unknown>;
}

export async function recordEvent(e: AuditEvent): Promise<void> {
  await insertAuditRow({
    customerId: e.customerId,
    userId: e.userId,
    action: e.action,
    target: e.target ?? null,
    detail: e.detail ?? {},
  });
}
