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
 *   'How much electricity did the facility consume in August 2025?' from
 *     the row 'facility_code: FAC-CHN; month: 2025-08; …'
 *     -> 'question does not name the row' (which facility?)
 *   answer 'The waste kg for FAC-CHN in June 2025 is 36,420 kilograms.'
 *     from the row '… waste_kg: 36420' -> 'number not as in passage':
 *     a model trained on such answers learnt to add commas itself and got
 *     them wrong ('3,6420', '56,700' for 5670; org01-esg-v2, 23 Dec)
 */
import {
  needsThePassage,
  normaliseQuestion,
  numbersBacked,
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
  if (!numbersBacked(qa.answer, passageText, true))
    return 'number not as in passage';
  if (!namesTheRow(qa.question, passageText))
    return 'question does not name the row';
  if (seen.has(normaliseQuestion(qa.question))) return 'duplicate';
  return null;
}

/**
 * A spreadsheet row ('facility_code: FAC-CHN; name: Chennai Plant; …') is
 * one record of many alike, so the question must say which: its first
 * value (the code) or its name column, and its month if it has one
 * ('2025-08' or 'August 2025'). Other passages always pass.
 */
export function namesTheRow(question: string, passageText: string) {
  const ids = rowIds(passageText);
  const q = question.toLowerCase();
  if (!ids.length) return true;
  const month = /\bmonth: (\d{4})-(\d{2})\b/.exec(passageText);
  return (
    ids.some((id) => q.includes(id.toLowerCase())) &&
    (!month || namesMonth(q, month[1]!, Number(month[2])))
  );
}

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];

function namesMonth(q: string, year: string, month: number) {
  const iso = `${year}-${String(month).padStart(2, '0')}`;
  return (
    q.includes(iso) || (q.includes(MONTHS[month - 1]!) && q.includes(year))
  );
}

/** A row's code + name values, e.g. ['FAC-DEL', 'Delhi Office']; [] if
 *  the text is not a 'field: value; …' row. make-qa.ts tells the teacher. */
export function rowIds(passageText: string): string[] {
  const fields = rowFields(passageText);
  return fields
    .filter(([key], i) => i === 0 || /name/i.test(key!))
    .map(([, value]) => value!.trim())
    .filter((v) => v.length > 0);
}

/** The row's value columns to ask about: not the code, name or period.
 *  'facility_code: FAC-CHN; month: 2025-08; electricity_kwh: 425370; …'
 *  -> ['electricity_kwh', 'diesel_litres', 'water_kl', 'waste_kg'] */
export function rowValueKeys(passageText: string): string[] {
  return rowFields(passageText)
    .slice(1)
    .map(([key]) => key!.trim())
    .filter((k) => !/name|month|year|date/i.test(k));
}

function rowFields(passageText: string): string[][] {
  const fields = passageText.split('; ').map((f) => f.split(': '));
  return fields.length < 3 || fields.some((f) => f.length < 2) ? [] : fields;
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
