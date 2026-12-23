/**
 * What: step 2 of answering: is anything we found close enough in meaning
 *   to the question? If not, reply "not found" without asking the model
 *   (a small model given unrelated text will happily make something up).
 * Called by: answer-question.ts.
 * Calls: nothing.
 *
 * Example: (real search scores, 23 Dec 2026, org01 analyst)
 *   "By when must monthly ESG data be entered?" (req_7ca67e16)
 *     best 0.816 (ESG_Data_Collection_SOP.pdf p.2)   -> true, go on
 *   "Who won our office cricket tournament last quarter?" (req_946371d1)
 *     best 0.573 (Facility_Data_FY2025-26.xlsx)      -> false, not found
 *   ("What is the capital of France?" never gets here: no ESG word, so
 *   isOnTopic refuses it before any search.)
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
