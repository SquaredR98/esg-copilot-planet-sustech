/**
 * What: spots greetings and thanks, answered with SMALL_TALK_TEXT before
 *   any search, so "Hi" never turns into a summary of whatever passages
 *   came closest.
 * Used by: the API's chat answer (answer-question.ts), first step.
 *
 * Examples: isSmallTalk('Hi there!') -> true; isSmallTalk('thanks so much')
 *   -> true; isSmallTalk('Hi, what is Scope 1?') -> false (a real question)
 */
export const SMALL_TALK_TEXT =
  'Hello! I answer questions about ESG reporting (BRSR, GRI) and your ' +
  'organisation\'s documents, with sources. For example: "What does BRSR ' +
  'Principle 6 cover?"';

/**
 * Greetings and thanks: answered with SMALL_TALK_TEXT before any search, so
 * "Hi" never turns into a summary of whatever passages came closest.
 */
const SMALL_TALK = [
  'hi',
  'hii+',
  'hello',
  'hey',
  'hiya',
  'good (morning|afternoon|evening)',
  'thanks?( you)?( so much)?',
  'thank you',
  'ok(ay)?',
  'cool',
  'bye',
  'goodbye',
  'how are you( doing)?',
  'who are you',
  'what can you do',
];
const SMALL_TALK_RE = new RegExp(
  `^ *(${SMALL_TALK.join('|')})( there| again| bot| assistant)? *$`,
);

export function isSmallTalk(q: string): boolean {
  const s = q
    .toLowerCase()
    .replace(/[^a-z ]/g, ' ')
    .replace(/\s+/g, ' ');
  return SMALL_TALK_RE.test(s);
}
