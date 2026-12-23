/**
 * What: shapes of the examples module's requests.
 * Called by: examples.routes.ts (bodies), examples.controller.ts (query).
 *
 * Examples:
 *   POST  /api/versions/:id/examples/generate  { "count": 40,
 *                                                "includeLibrary": false }
 *   GET   /api/versions/:id/examples?kind=qa&status=kept&page=0
 *   PATCH /api/examples/ex_b65cdd60087f  { "status": "approved" }
 *         or { "answer": "Total electricity … was 12,480 MWh." }
 */
import { z } from 'zod';

// Shared with the web (same rules in the browser form and here).
export { ExamplePatch, GenerateExamplesRequest } from '@esg/shared';

export const ListQuery = z.object({
  status: z.enum(['kept', 'approved', 'removed']).optional(),
  kind: z.enum(['qa', 'not_found', 'refuse']).optional(),
  page: z.coerce.number().int().min(0).default(0),
});
export type ListQuery = z.infer<typeof ListQuery>;
