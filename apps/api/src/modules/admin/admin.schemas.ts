/**
 * What: shapes of the admin module's requests.
 * Called by: admin.controller.ts.
 *
 * Example:
 *   GET /api/admin/activity?limit=2            newest 2 events
 *   GET /api/admin/activity?limit=2&before=209 the 2 before event 209
 *   GET /api/admin/answers?before=2026-12-23T09:31:07.512Z  older answers
 */
import { z } from 'zod';

export const ActivityQuery = z.object({
  before: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export type ActivityQuery = z.infer<typeof ActivityQuery>;

export const AnswersQuery = z.object({
  before: z.iso.datetime().optional(), // createdAt of the last row seen
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type AnswersQuery = z.infer<typeof AnswersQuery>;
