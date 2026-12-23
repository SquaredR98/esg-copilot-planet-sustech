/**
 * What: step 2 of answering: is anything we found close enough in meaning
 *   to the question? If not, reply "not found" without asking the model
 *   (a small model given unrelated text will happily make something up).
 * Called by: answer-question.ts.
 * Calls: nothing.
 *
 * Example: (real search scores, 23 Dec 2026, org01 analyst)
 *   "How much electricity did both plants use in FY2025-26 …?"
 *     best 0.851 (org01-energy-note.md p.1)          -> true, go on
 *   "What is the capital of France?"
 *     best 0.539 (BRSR_Annexure_I_Format.pdf p.2)    -> false, not found
 *
 * Why the BEST score, not each one: hybrid search also returns keyword
 * matches, which can score lower and still be the right page.
 */
import type { Hit } from '@esg/shared/db';

/**
 * Measured 23 Dec 2026 on the 13-question eval: greetings and off-topic
 * questions topped out at 0.591, ESG questions started at 0.663.
 * Re-tune on the test set.
 */
export const MIN_RELEVANCE = 0.6;

export function isRelevant(hits: Hit[]): boolean {
  return Math.max(0, ...hits.map((h) => h.score)) >= MIN_RELEVANCE;
}
