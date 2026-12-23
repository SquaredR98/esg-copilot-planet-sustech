/**
 * What: the checks every teacher reply must pass before it becomes a qa
 *   example. The first failing check is the reason shown on the Examples
 *   page ("dropped: 1 no usable fact").
 * Called by: make-qa.ts. Tested in qa-checks.test.ts with real replies.
 *
 * Examples (real teacher replies, 23 Dec):
 *   question 'What does the BRS' -> 'question incomplete' (cut off)
 *   answer 'A sustainability analyst would ask: "What is …?"'
 *     -> 'answer repeats the question'
 *   'What was the total electricity consumed across both plants in
 *     FY2025-26?' a second time, while the first one was approved in an
 *     earlier run -> 'duplicate' (this slipped through before 23 Dec)
 */
import {
  needsThePassage,
  normaliseQuestion,
  quoteInPassage,
} from '@esg/shared';
import type { TeacherQa } from './teacher.js';

export function reasonToDrop(
  qa: TeacherQa | null,
  passageText: string,
  seen: Set<string>,
): string | null {
  if (!qa || !qa.question.trim()) return 'no usable fact';
  if (!isQuestion(qa.question)) return 'question incomplete';
  if (needsThePassage(qa.question)) return 'question needs the passage';
  if (/\[(EMAIL|PHONE|NAME)\]/i.test(qa.question + qa.answer))
    return 'personal data';
  if (!isStatement(qa.question, qa.answer))
    return 'answer repeats the question';
  if (!quoteInPassage(qa.quote, passageText)) return 'quote not in passage';
  if (seen.has(normaliseQuestion(qa.question))) return 'duplicate';
  return null;
}

/** A whole question: long enough and ending with "?". */
export function isQuestion(q: string): boolean {
  return q.trim().length >= 15 && q.trim().endsWith('?');
}

/** The answer must answer: not a question, not the question repeated. */
export function isStatement(question: string, answer: string): boolean {
  const a = normaliseQuestion(answer);
  return (
    a.length > 0 &&
    !answer.trim().endsWith('?') &&
    !a.includes(normaliseQuestion(question)) &&
    !/\bwould ask\b/i.test(answer)
  );
}
