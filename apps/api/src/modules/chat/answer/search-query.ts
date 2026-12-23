/**
 * What: the text to SEARCH with. A short follow-up ("And for diesel?")
 *   has no subject of its own, so it is searched together with the
 *   previous question. The model still gets the real question + history.
 * Called by: answer-question.ts.
 *
 * Examples (test questions F01, F03):
 *   searchQuery('And for diesel?', [user: 'What is the India grid
 *     electricity factor for 2025 in our factor table?', assistant: …])
 *   -> 'What is the India grid electricity factor for 2025 in our factor
 *       table? And for diesel?'
 *   searchQuery('How much diesel did FAC-CHN use in February 2026?', …)
 *   -> unchanged (7+ words: a question of its own)
 */
import type { ChatMsg } from '@esg/shared';

const SHORT = 6; // words

export function searchQuery(question: string, history: ChatMsg[]): string {
  const words = question.trim().split(/\s+/).length;
  const previous = history.filter((m) => m.role === 'user').at(-1);
  return previous && words <= SHORT
    ? `${previous.content} ${question}`
    : question;
}
