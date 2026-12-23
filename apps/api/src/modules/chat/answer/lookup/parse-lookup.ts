/**
 * What: does the question ask for ONE value from the organisation's own
 *   tables (a factor from emission_factors.csv, or a facility's monthly
 *   use from the facility data)? Plain pattern matching, no AI.
 *   A follow-up starting "And …" ("And for diesel?") borrows what it
 *   leaves out from the previous user question.
 *   Too vague to look up ("What were the emissions?") -> ask which.
 * Called by: lookup-answer.ts. Tested in parse-lookup.test.ts.
 *
 * Examples (test questions N01, N05, F01, U03):
 *   'What is the India grid electricity factor for 2025 in our factor
 *    table?' -> { kind: 'factor', code: 'GRID_ELEC', year: 2025,
 *    region: 'IN' }
 *   'How much diesel did FAC-CHN use in February 2026?' -> { kind:
 *    'usage', field: 'diesel_litres', unit: 'litres', period: { mode:
 *    'month', months: ['2026-02'], … }, texts: [the question] }
 *   '… change from April 2025 to May 2025?' / '… in FY2025-26?' -> the
 *    same with period mode 'change' / 'total' (parse-period.ts)
 *   'And for diesel?' after the N01 question -> { kind: 'factor',
 *    code: 'DIESEL', year: 2025, region: 'IN' }
 *   'What were the emissions?' -> { kind: 'clarify', … }
 */
import type { ChatMsg } from '@esg/shared';
import { type CalcRequest, fuelOf, monthOf } from '../calculate/parse-calc.js';
import { type Period, periodOf } from './parse-period.js';

export type Lookup =
  | {
      kind: 'factor';
      code: CalcRequest['code'];
      year: number | null;
      region: 'IN' | null;
    }
  | {
      kind: 'usage';
      field: string;
      unit: string;
      period?: Period;
      texts: string[]; // where to look for the facility name
    }
  | { kind: 'clarify'; answer: string };

const USAGE: [RegExp, string, string][] = [
  [/electric|\bkwh\b/, 'electricity_kwh', 'kWh'],
  [/\bdiesel\b/, 'diesel_litres', 'litres'],
  [/\bwater\b/, 'water_kl', 'kL'],
  [/\bwaste\b/, 'waste_kg', 'kg'],
];

const ASKS_VALUE =
  /\b(what (is|was|are|were)|how much|how many|by what|by how much)\b/;
const VAGUE_EMISSIONS = new RegExp(
  '\\b(what (were|are|was) (the |our )?(total )?emissions' +
    '|how much (co2|carbon|emissions?))\\b',
);
// A follow-up that leaves its subject out: 'And for diesel?'
const FOLLOW_UP = /^\s*(and|what about|how about|same for)\b/i;

function partsOf(question: string) {
  const q = question.toLowerCase();
  const month = monthOf(q);
  return {
    factor: /\bfactors?\b/.test(q) && ASKS_VALUE.test(q),
    usage:
      ASKS_VALUE.test(q) &&
      /\b(use|used|consume|consumed|consumption|produce|produced)\b/.test(q),
    code: fuelOf(q),
    usageField: USAGE.find(([re]) => re.test(q)),
    month,
    year: month
      ? Number(month.slice(0, 4))
      : Number(/\b(20\d\d)\b/.exec(q)?.[1]) || null,
    region: /\bindia\b/.test(q) ? ('IN' as const) : null,
  };
}

function previousQuestion(question: string, history: ChatMsg[]) {
  if (!FOLLOW_UP.test(question)) return undefined;
  return history.filter((m) => m.role === 'user').at(-1)?.content;
}

export function parseLookup(
  question: string,
  history: ChatMsg[] = [],
): Lookup | null {
  const prev = previousQuestion(question, history);
  const now = partsOf(question);
  const was = prev ? partsOf(prev) : null;
  const code = now.code ?? was?.code ?? null;
  if (now.factor || (was?.factor && !now.usage)) {
    if (!code) return null;
    const year = now.year ?? was?.year ?? null;
    return {
      kind: 'factor',
      code,
      year,
      region: now.region ?? was?.region ?? null,
    };
  }
  const field = now.usageField ?? was?.usageField;
  if ((now.usage || was?.usage) && field) {
    const texts = prev ? [question, prev] : [question];
    const period = periodOf(question) ?? (prev ? periodOf(prev) : undefined);
    return { kind: 'usage', field: field[1], unit: field[2], period, texts };
  }
  if (VAGUE_EMISSIONS.test(question.toLowerCase()) && !code)
    return {
      kind: 'clarify',
      answer:
        'Which emissions do you mean: which facility, which fuel ' +
        '(grid electricity, diesel) and which month?',
    };
  return null;
}
