/**
 * What: which months a facility-usage question is about, and what to do
 *   with them. Plain pattern matching, no AI.
 *     one month                      -> 'month'  (read that row)
 *     two months + change / % words  -> 'change' (percent change, by code)
 *     a fiscal year or a year alone  -> 'total'  (sum of its months)
 * Called by: parse-lookup.ts. Tested in parse-period.test.ts.
 *
 * Examples:
 *   'How much diesel did FAC-CHN use in February 2026?'
 *     -> { mode: 'month', months: ['2026-02'], label: '2026-02' }
 *   'By what percent did FAC-PUNE electricity use change from April 2025
 *    to May 2025?' -> { mode: 'change', months: ['2025-04', '2025-05'],
 *    label: '2025-04 to 2025-05' }
 *   'What was the total water used by FAC-CHN in FY2025-26?'
 *     -> { mode: 'total', months: ['2025-04', … '2026-03'],
 *          label: 'FY2025-26' }
 *   'How much waste did FAC-PUNE produce in 2025?' -> { mode: 'total',
 *     months: ['2025-01', … '2025-12'], label: '2025' }
 */
import { monthOf } from '../calculate/parse-calc.js';

export type Period = {
  mode: 'month' | 'change' | 'total';
  months: string[]; // 'YYYY-MM', in order
  label: string;
};

const CHANGE = /\b(change|changed|increase|decrease|differ|compare)|%|percent/;
const MONTH_NAMES =
  '(january|february|march|april|may|june|july|august|september|' +
  'october|november|december)\\s+20\\d\\d|20\\d\\d-(0[1-9]|1[0-2])';

/** Every month named in the text, in the order written. */
export function monthsOf(q: string): string[] {
  const found = q.match(new RegExp(`\\b(${MONTH_NAMES})\\b`, 'g')) ?? [];
  return found.map((m) => monthOf(m)!).filter(Boolean);
}

/** 'YYYY-MM' for n months starting at year-month. */
function monthRun(year: number, month: number, n: number): string[] {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(year, month - 1 + i, 1));
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    return `${d.getUTCFullYear()}-${m}`;
  });
}

export function periodOf(question: string): Period | undefined {
  const q = question.toLowerCase();
  const months = monthsOf(q);
  if (months.length >= 2 && CHANGE.test(q)) {
    const [from, to] = [months[0]!, months.at(-1)!];
    return { mode: 'change', months: [from, to], label: `${from} to ${to}` };
  }
  if (months.length) return { mode: 'month', months, label: months[0]! };
  const fy = /\bfy\s?(20\d\d)-(\d\d)\b/.exec(q);
  if (fy)
    return {
      mode: 'total',
      months: monthRun(Number(fy[1]), 4, 12), // April to March
      label: `FY${fy[1]}-${fy[2]}`,
    };
  const year = /\b(20\d\d)\b/.exec(q)?.[1];
  if (year)
    return {
      mode: 'total',
      months: monthRun(Number(year), 1, 12),
      label: year,
    };
  return undefined;
}
