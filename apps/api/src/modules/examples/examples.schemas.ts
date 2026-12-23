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

/** '' or null (an empty CSV cell, a JSON null) means "not given". */
const given = (v: unknown) => (v === '' || v === null ? undefined : v);

/**
 * One uploaded question/answer pair (assignment Appendix C.2). `origin` in
 * the file is ignored: every uploaded pair is stored as 'uploaded'.
 *   {"question": "By when must monthly ESG data be entered?",
 *    "answer": "By the 10th working day of the next month.",
 *    "source_file": "ESG_Data_Collection_SOP.pdf", "page": 2,
 *    "quote": "…", "origin": "uploaded", "split": "train"}
 */
export const UploadedPair = z.object({
  question: z.string().trim().min(1),
  answer: z.string().trim().min(1),
  source_file: z.string().trim().min(1),
  page: z.preprocess(given, z.coerce.number().int().min(1).optional()),
  quote: z.string().trim().min(1),
  split: z.preprocess(given, z.enum(['train', 'test']).optional()),
});
export type UploadedPair = z.infer<typeof UploadedPair>;
