/**
 * What: one page of the activity log, plus where the next page starts.
 * Called by: admin.controller.ts (GET /api/admin/activity).
 * Calls: activity.repository.ts.
 *
 * Example (real):
 *   getActivity('org01', { limit: 2 }) -> { rows: [210, 209], next: 209 }
 *   the page then asks ?before=209 for the next 2
 *   a short last page -> next: null (nothing older)
 *
 * The log is append-only: there is no URL to change or delete an event.
 */
import type { ActivityQuery } from './admin.schemas.js';
import { listActivity } from './activity.repository.js';

export async function getActivity(customerId: string, q: ActivityQuery) {
  const rows = await listActivity(customerId, q);
  const full = rows.length === q.limit;
  return { rows, next: full ? rows.at(-1)!.id : null };
}
