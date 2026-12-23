/**
 * What: one page of chat answers (newest first), plus where the next page
 *   starts: "for any answer: the version used, the sources found, the
 *   checks performed and the time taken".
 * Called by: admin.controller.ts (GET /api/admin/answers).
 * Calls: answers.repository.ts.
 *
 * Example: getAnswers('org01', { limit: 20 }) -> { rows: [20 answers],
 *   next: '2026-12-23T09:31:07.512Z' } -> the page then asks
 *   ?before=<next>; a short last page -> next: null.
 */
import type { AnswersQuery } from './admin.schemas.js';
import { listAnswers } from './answers.repository.js';

export async function getAnswers(customerId: string, q: AnswersQuery) {
  const rows = await listAnswers(customerId, q);
  const full = rows.length === q.limit;
  return { rows, next: full ? rows.at(-1)!.createdAt.toISOString() : null };
}
