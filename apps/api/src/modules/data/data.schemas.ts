/**
 * What: shapes of the data module's requests.
 * Called by: data.routes.ts (bodies), controllers (query, upload fields).
 *
 * Examples:
 *   POST /api/datasets                 { "name": "Main" }
 *   POST /api/datasets/:id/files       form field accessGroup=finance
 *   GET  /api/files/:id/view?page=24   (the cited page to open)
 */
import { z } from 'zod';

export const CreateDatasetBody = z.object({
  name: z.string().trim().min(1).max(100),
});

/** Access group names look like all_staff, finance (letters and _). */
export const UploadFields = z.object({
  accessGroup: z
    .string()
    .regex(/^[a-z_]{1,40}$/)
    .default('all_staff'),
});

export const ViewQuery = z.object({
  page: z.coerce.number().int().positive().optional(),
  sheet: z.string().max(100).optional(),
  row: z.string().max(20).optional(),
});
