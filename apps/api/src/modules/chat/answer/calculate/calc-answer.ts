/**
 * What: answers a calculation question WITHOUT the model (Rule 2: code
 *   does the maths). Reads the amount from the question or from the
 *   facility data row, the factor from the organisation's factor table,
 *   computes with shared/calc.ts, and cites both rows as sources.
 * Called by: answer-question.ts, before search. null = not a calculation.
 * Calls: parse-calc.ts, pick-factor.ts, calc.repository.ts, computeEmissions.
 *
 * Example (real, starter question Q07, org01 analyst):
 *   "What were Pune Plant's Scope 2 emissions in April 2025?" ->
 *   'Pune Plant (FAC-PUNE) used 621960 kWh in 2025-04 [1]. The GRID_ELEC
 *    factor for IN 2025 is 0.71 kgCO2e/kWh [2]. Emissions: 621960 kWh x
 *    0.71 kgCO2e/kWh / 1000 = 441.592 tCO2e (calculated by code).'
 *   sources: [1] Facility_Data_FY2025-26.xlsx Monthly_Data row 2,
 *            [2] emission_factors.csv row 3; helperCalls: computeEmissions
 *   No facility / month / amount found -> asks which (needs_clarification)
 */
import { type ChatAnswer, computeEmissions } from '@esg/shared';
import type { Hit } from '@esg/shared/db';
import type { Principal } from '../../../../common/principal.js';
import { toSource } from '../to-source.js';
import * as repo from './calc.repository.js';
import { parseCalcRequest, type CalcRequest } from './parse-calc.js';
import { type Picked, pickFactor } from './pick-factor.js';

type Base = Omit<ChatAnswer, 'answer' | 'status'>;
type Activity = { amount: string; unit: string; text: string; hit?: Hit };

const FIELD = {
  GRID_ELEC: ['electricity_kwh', 'kWh'],
  DIESEL: ['diesel_litres', 'litres'],
} as const;

const clarify = (base: Base, answer: string): ChatAnswer => ({
  ...base,
  answer,
  status: 'needs_clarification',
});

export async function calcAnswer(
  p: Principal,
  question: string,
  base: Base,
): Promise<ChatAnswer | null> {
  const req = parseCalcRequest(question);
  if (!req) return null;
  const factors = await repo.factorRows(p);
  if (!factors.length) return null; // no factor table: answer as usual
  const picked = pickFactor(factors, req);
  if (picked === 'ambiguous')
    return clarify(base, `Which year's ${req.code} factor should I use?`);
  const activity = req.amount
    ? { amount: req.amount, unit: req.unit!, text: '' }
    : await facilityActivity(p, question, req);
  if (!picked || !activity)
    return clarify(
      base,
      'Which facility and month should I use (or how many kWh / litres)?',
    );
  let r: ReturnType<typeof computeEmissions>;
  try {
    r = computeEmissions(activity.amount, activity.unit, picked.factor);
  } catch {
    return clarify(
      base,
      `Which unit is that in? ${req.code} needs ${picked.factor.unit}.`,
    );
  }
  return calculatedReply(base, activity, picked, r);
}

/** The answer text, both rows as sources, and the helper call record. */
function calculatedReply(
  base: Base,
  activity: Activity,
  picked: Picked,
  r: ReturnType<typeof computeEmissions>,
): ChatAnswer {
  const hits = activity.hit ? [activity.hit, picked.hit] : [picked.hit];
  const f = picked.factor;
  const n = hits.length; // the factor is the last source
  return {
    ...base,
    status: 'answered',
    answer:
      `${activity.text}The ${f.factorCode} factor for ${f.region} ${f.year} ` +
      `is ${f.value} ${f.unit} [${n}]. Emissions: ${r.inputs.normalised} x ` +
      `${f.value} ${f.unit} / 1000 = ${r.tCo2e} tCO2e (calculated by code).`,
    sources: hits.map((h, i) =>
      toSource(i + 1, h, h.passage.text.slice(0, 200), true),
    ),
    helperCalls: [
      {
        name: 'computeEmissions',
        inputs: { ...r.inputs, factor: `${f.file} row ${f.row}` },
        output: { kgCo2e: r.kgCo2e, tCo2e: r.tCo2e, formula: r.formula },
      },
    ],
  };
}

/** The month's amount from the facility data, e.g. 621960 kWh. */
async function facilityActivity(
  p: Principal,
  question: string,
  req: CalcRequest,
): Promise<Activity | null> {
  const field = FIELD[req.code as keyof typeof FIELD];
  if (!field || !req.month) return null;
  const q = question.toLowerCase();
  const facility = (await repo.facilityRows(p))
    .map((h) => repo.rowFields(h.passage.text))
    .find((f) =>
      [f.facility_code, f.name, f.city].some(
        (v) => v && q.includes(v.toLowerCase()),
      ),
    );
  if (!facility?.facility_code) return null;
  const hit = await repo.monthRow(p, facility.facility_code, req.month);
  const amount = hit && repo.rowFields(hit.passage.text)[field[0]];
  if (!hit || !amount) return null;
  return {
    amount,
    unit: field[1],
    hit,
    text:
      `${facility.name} (${facility.facility_code}) used ${amount} ` +
      `${field[1]} in ${req.month} [1]. `,
  };
}
