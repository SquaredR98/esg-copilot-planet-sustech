/**
 * What: shapes of the admin module's requests.
 * Called by: admin.controller.ts.
 *
 * Example:
 *   GET /api/admin/activity?limit=2            newest 2 events
 *   GET /api/admin/activity?limit=2&before=209 the 2 before event 209
 */
import { z } from 'zod';

export const ActivityQuery = z.object({
  before: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export type ActivityQuery = z.infer<typeof ActivityQuery>;
