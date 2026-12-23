/**
 * What: answers a facility-usage question from the facility rows, by
 *   code, never by the model (rule 2). Each row used is a source.
 *     month   'FAC-CHN, February 2026'     -> the value in that row
 *     change  'FAC-PUNE, April -> May 2025' -> percent change (percentChange)
 *     total   'FAC-CHN, FY2025-26'         -> exact sum of its month rows
 *             (sumValues); months without a row are named in the answer
 *   No facility named -> asks which; a code not in the data -> not found.
 * Called by: lookup-answer.ts. Calls: calc.repository.ts, shared calc.ts.
 *
 * Examples (org01 facility data FY2025-26):
 *   month  -> 'Chennai Plant (FAC-CHN) used 8930 litres (diesel_litres)
 *             in 2026-02 [1].'
 *   change -> 'Pune Plant (FAC-PUNE) used 621960 kWh (electricity_kwh) in
 *             2025-04 [1] and … in 2025-05 [2]: a change of … % (calculated
 *             by code).'
 *   total  -> 'Pune Plant (FAC-PUNE) produced 420290 kg (waste_kg) in
 *             2025: the sum of 9 monthly rows (calculated by code).
 *             No rows for 2025-01, 2025-02, 2025-03.'
 */
import {
  type ChatAnswer,
  NOT_FOUND_TEXT,
  percentChange,
  sumValues,
} from '@esg/shared';
import type { Hit } from '@esg/shared/db';
import type { Principal } from '../../../../common/principal.js';
import * as repo from '../calculate/calc.repository.js';
import type { Lookup } from './parse-lookup.js';

export type Reply = Pick<ChatAnswer, 'answer' | 'status'> & { hits?: Hit[] };
type Usage = Extract<Lookup, { kind: 'usage' }>;
type Row = Record<string, string>;
type Facility = { code: string; name: string };

export const notFound = (why: string): Reply => ({
  status: 'not_found',
  answer: `${NOT_FOUND_TEXT} ${why}`,
});

export async function usageReply(
  p: Principal,
  l: Usage,
): Promise<Reply | null> {
  const facilities = (await repo.facilityRows(p)).map((h) =>
    repo.rowFields(h.passage.text),
  );
  if (!facilities.length) return null; // no facility table
  const f = facilityNamed(l.texts, facilities);
  const askedCode = /\bfac-[a-z]+\b/i.exec(l.texts[0]!)?.[0].toUpperCase();
  if (!f && askedCode)
    return notFound(`${askedCode} is not in your facility data.`);
  if (!f) {
    const names = facilities.map((x) => `${x.name} (${x.facility_code})`);
    return {
      status: 'needs_clarification',
      answer: `Which facility (${names.join(', ')}) and which month?`,
    };
  }
  if (!l.period) return null; // no month or year: search as usual
  const facility = { code: f.facility_code!, name: f.name! };
  if (l.period.mode === 'total') return totalReply(p, l, facility);
  if (l.period.mode === 'change') return changeReply(p, l, facility);
  return monthReply(p, l, facility, l.period.months[0]!);
}

function facilityNamed(texts: string[], facilities: Row[]) {
  return texts
    .map((t) => t.toLowerCase())
    .flatMap((t) =>
      facilities.filter((f) =>
        [f.facility_code, f.name, f.city].some(
          (v) => v && t.includes(v.toLowerCase()),
        ),
      ),
    )[0];
}

const who = (f: Facility) => `${f.name} (${f.code})`;
/** Waste is produced; energy and water are used. */
const verb = (field: string) => (field === 'waste_kg' ? 'produced' : 'used');
/** 'Pune Plant (FAC-PUNE) used 621960 kWh (electricity_kwh)' */
const said = (f: Facility, l: Usage, value: string) =>
  `${who(f)} ${verb(l.field)} ${value} ${l.unit} (${l.field})`;
const valueOf = (h: Hit, field: string) =>
  repo.rowFields(h.passage.text)[field];

async function monthReply(p: Principal, l: Usage, f: Facility, m: string) {
  const hit = await repo.monthRow(p, f.code, m);
  const value = hit && valueOf(hit, l.field);
  if (!hit || !value) return notFound(`No ${f.code} row for ${m}.`);
  return {
    status: 'answered' as const,
    answer: `${said(f, l, value)} in ${m} [1].`,
    hits: [hit],
  };
}

async function changeReply(p: Principal, l: Usage, f: Facility) {
  const [from, to] = l.period!.months as [string, string];
  const [a, b] = await Promise.all([
    repo.monthRow(p, f.code, from),
    repo.monthRow(p, f.code, to),
  ]);
  const [va, vb] = [a && valueOf(a, l.field), b && valueOf(b, l.field)];
  if (!a || !va) return notFound(`No ${f.code} row for ${from}.`);
  if (!b || !vb) return notFound(`No ${f.code} row for ${to}.`);
  if (Number(va) === 0)
    return notFound(`${from} is 0, so a percent change is undefined.`);
  const pct = percentChange(va, vb);
  const sign = Number(pct) > 0 ? '+' : '';
  return {
    status: 'answered' as const,
    answer:
      `${said(f, l, va)} in ${from} [1] and ` +
      `${vb} ${l.unit} in ${to} [2]: a change of ${sign}${pct} % ` +
      '(calculated by code).',
    hits: [a, b],
  };
}

async function totalReply(p: Principal, l: Usage, f: Facility) {
  const { months, label } = l.period!;
  const rows = (await repo.facilityMonthRows(p, f.code))
    .map((h) => ({ h, month: repo.rowFields(h.passage.text).month! }))
    .filter((r) => months.includes(r.month) && valueOf(r.h, l.field))
    .sort((x, y) => x.month.localeCompare(y.month));
  if (!rows.length) return notFound(`No ${f.code} rows for ${label}.`);
  const total = sumValues(rows.map((r) => valueOf(r.h, l.field)!));
  const missing = months.filter((m) => !rows.some((r) => r.month === m));
  const gap = missing.length ? ` No rows for ${missing.join(', ')}.` : '';
  return {
    status: 'answered' as const,
    answer:
      `${said(f, l, total)} in ${label}: the sum ` +
      `of ${rows.length} monthly rows (calculated by code).${gap}`,
    hits: rows.map((r) => r.h),
  };
}
