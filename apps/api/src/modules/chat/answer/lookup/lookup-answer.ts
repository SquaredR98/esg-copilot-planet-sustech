/**
 * What: answers "one value from our own table" questions WITHOUT the
 *   model: the number is read from the row and that row is the source,
 *   so it cannot be miscopied (a 1.5B model mixed up months and rows).
 *   Factor rule as in pick-factor.ts; no year asked and the table has
 *   several -> asks which year. A facility code that is not in the
 *   facility data -> not found; no facility named -> asks which.
 * Called by: answer-question.ts, after calculations, before search.
 *   null = not a lookup (or the org has no such table): search as usual.
 * Calls: parse-lookup.ts, ../calculate/calc.repository.ts, pickFactor.
 *
 * Examples (real, org01 analyst, test questions N01, N05, X03, U01):
 *   'What is the India grid electricity factor for 2025 in our factor
 *    table?' -> 'The GRID_ELEC factor for IN 2025 is 0.71 kgCO2e/kWh
 *    [1].' source [1] emission_factors.csv row 3
 *   'How much diesel did FAC-CHN use in February 2026?' -> 'Chennai
 *    Plant (FAC-CHN) used 8930 litres (diesel_litres) in 2026-02 [1].'
 *   'How much electricity did FAC-MUM use in April 2025?' -> not_found
 *   'What is the grid electricity factor?' -> needs_clarification
 */
import { type ChatAnswer, type ChatMsg, NOT_FOUND_TEXT } from '@esg/shared';
import type { Hit } from '@esg/shared/db';
import type { Principal } from '../../../../common/principal.js';
import * as repo from '../calculate/calc.repository.js';
import { pickFactor, toFactor } from '../calculate/pick-factor.js';
import { toSource } from '../to-source.js';
import { type Lookup, parseLookup } from './parse-lookup.js';

type Base = Omit<ChatAnswer, 'answer' | 'status'>;
type Reply = Pick<ChatAnswer, 'answer' | 'status'> & { hit?: Hit };

export async function lookupAnswer(
  p: Principal,
  question: string,
  history: ChatMsg[],
  base: Base,
): Promise<ChatAnswer | null> {
  const lookup = parseLookup(question, history);
  if (!lookup) return null;
  const reply =
    lookup.kind === 'clarify'
      ? { answer: lookup.answer, status: 'needs_clarification' as const }
      : lookup.kind === 'factor'
        ? await factorReply(p, lookup)
        : await usageReply(p, lookup);
  if (!reply) return null;
  const { hit, ...rest } = reply;
  const sources = hit ? [toSource(1, hit, hit.passage.text, true)] : [];
  return { ...base, ...rest, sources };
}

async function factorReply(
  p: Principal,
  l: Extract<Lookup, { kind: 'factor' }>,
): Promise<Reply | null> {
  const rows = await repo.factorRows(p);
  if (!rows.length) return null; // no factor table: search as usual
  const picked = pickFactor(rows, l);
  if (picked === 'ambiguous') {
    const years = rows
      .map(toFactor)
      .filter((f) => f.factorCode === l.code)
      .map((f) => f.year);
    const list = [...new Set(years)].sort().join(' and ');
    return {
      status: 'needs_clarification',
      answer: `The factor table has ${l.code} for ${list}. Which year?`,
    };
  }
  if (!picked) return notFound(`No ${l.code} factor in your factor table.`);
  const f = picked.factor;
  return {
    status: 'answered',
    answer:
      `The ${f.factorCode} factor for ${f.region} ${f.year} is ` +
      `${f.value} ${f.unit} [1].`,
    hit: picked.hit,
  };
}

async function usageReply(
  p: Principal,
  l: Extract<Lookup, { kind: 'usage' }>,
): Promise<Reply | null> {
  const facilities = (await repo.facilityRows(p)).map((h) =>
    repo.rowFields(h.passage.text),
  );
  if (!facilities.length) return null; // no facility table
  const facility = l.texts
    .map((t) => t.toLowerCase())
    .flatMap((t) =>
      facilities.filter((f) =>
        [f.facility_code, f.name, f.city].some(
          (v) => v && t.includes(v.toLowerCase()),
        ),
      ),
    )[0];
  const askedCode = /\bfac-[a-z]+\b/i.exec(l.texts[0]!)?.[0].toUpperCase();
  if (!facility && askedCode)
    return notFound(`${askedCode} is not in your facility data.`);
  if (!facility) {
    const names = facilities.map((f) => `${f.name} (${f.facility_code})`);
    return {
      status: 'needs_clarification',
      answer: `Which facility (${names.join(', ')}) and which month?`,
    };
  }
  if (!l.month) return null; // a year or a total: search as usual
  const hit = await repo.monthRow(p, facility.facility_code!, l.month);
  const value = hit && repo.rowFields(hit.passage.text)[l.field];
  if (!hit || !value)
    return notFound(`No ${facility.facility_code} row for ${l.month}.`);
  return {
    status: 'answered',
    answer:
      `${facility.name} (${facility.facility_code}) used ${value} ` +
      `${l.unit} (${l.field}) in ${l.month} [1].`,
    hit,
  };
}

const notFound = (why: string): Reply => ({
  status: 'not_found',
  answer: `${NOT_FOUND_TEXT} ${why}`,
});
