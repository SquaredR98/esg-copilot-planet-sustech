/**
 * What: the checks an uploaded pair must pass to become a training example.
 *   They are the generated pairs' checks: the quote must be found word for
 *   word in the named file (on the named page), the answer's numbers must
 *   be in that passage, no personal data, no duplicates.
 * Called by: upload-pairs.service.ts. Tested in check-pair.test.ts.
 *
 * Example (org01, ESG_Data_Collection_SOP.pdf):
 *   checkPair({ question: 'How long are evidence files kept?',
 *     answer: 'For 8 years.', source_file: 'ESG_Data_Collection_SOP.pdf',
 *     page: 5, quote: 'Evidence files and the change log are kept for 8
 *     years.' }, passages, seen) -> { passage: <the page 5 passage> }
 *   the same with page: 2 -> { reason: 'quote not found on that page' }
 *   answer 'For 10 years.' -> { reason: 'number not in the passage' }
 */
import {
  isQuestion,
  isStatement,
  maskPii,
  needsThePassage,
  normaliseQuestion,
  numbersBacked,
  quoteInPassage,
} from '@esg/shared';
import type { UploadedPair } from './examples.schemas.js';

/** A passage a pair may cite: this version's trainable files only. */
export type Candidate = {
  id: string;
  text: string;
  fileId: string;
  fileName: string;
  pageStart: number | null;
  pageEnd: number | null;
};

const MAX_QUESTION = 300;
const MAX_ANSWER = 1000;

export function checkPair(
  pair: UploadedPair,
  candidates: Candidate[],
  seen: Set<string>,
): { reason: string } | { passage: Candidate } {
  const reason = textProblem(pair) ?? (seen.has(key(pair)) && 'duplicate');
  if (reason) return { reason };
  const inFile = candidates.filter((c) => c.fileName === pair.source_file);
  if (!inFile.length)
    return { reason: 'source_file is not a trainable file of this version' };
  const onPage = inFile.filter((c) => covers(c, pair.page));
  const passage = onPage.find((c) => quoteInPassage(pair.quote, c.text));
  if (!passage)
    return {
      reason: pair.page ? 'quote not found on that page' : 'quote not found',
    };
  if (!numbersBacked(pair.answer, passage.text, true))
    return { reason: 'number not in the passage' };
  return { passage };
}

export const key = (pair: UploadedPair) => normaliseQuestion(pair.question);

function textProblem({ question, answer }: UploadedPair): string | null {
  if (!isQuestion(question)) return 'question must end with "?"';
  if (question.length > MAX_QUESTION) return 'question too long';
  if (answer.length > MAX_ANSWER) return 'answer too long';
  if (needsThePassage(question)) return 'question needs the passage';
  if (!isStatement(question, answer)) return 'answer repeats the question';
  const masked = maskPii(`${question}\n${answer}`).counts;
  if (Object.keys(masked).length) return 'personal data';
  return null;
}

/** No page given, or a file without pages (Markdown, rows): any passage. */
function covers(c: Candidate, page: number | undefined) {
  if (page === undefined || c.pageStart === null) return true;
  return c.pageStart <= page && page <= (c.pageEnd ?? c.pageStart);
}
