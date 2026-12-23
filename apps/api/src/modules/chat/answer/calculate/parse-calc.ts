/**
 * What: does the question ask us to CALCULATE emissions, and with what?
 *   Plain pattern matching, no AI. A calculation needs a fuel (or grid
 *   electricity) plus either an amount in the question or a facility +
 *   month to read the amount from the facility data.
 * Called by: calc-answer.ts. Tested in parse-calc.test.ts.
 *
 * Examples (test questions Q07, K02, K03):
 *   "What were Pune Plant's Scope 2 emissions in April 2025
 *    (location-based)?" -> { code: 'GRID_ELEC', month: '2025-04',
 *    year: 2025, region: null }
 *   "How many tCO2e is 50,000 kWh of grid electricity in India in 2025?"
 *    -> { code: 'GRID_ELEC', amount: '50000', unit: 'kWh', year: 2025,
 *    region: 'IN' }
 *   "What are the emissions from burning 1,000 litres of diesel?"
 *    -> { code: 'DIESEL', amount: '1000', unit: 'litres', year: null }
 *   "What is the difference between Scope 1 and Scope 2 emissions?"
 *    -> null (no amount, no month: not a calculation)
 */
export interface CalcRequest {
  code: 'GRID_ELEC' | 'DIESEL' | 'PETROL' | 'LPG';
  amount?: string;
  unit?: string;
  month?: string; // 'YYYY-MM'
  year: number | null;
  region: 'IN' | null;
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

export const fuelOf = (q: string): CalcRequest['code'] | null =>
  /\bdiesel\b/.test(q)
    ? 'DIESEL'
    : /\bpetrol\b/.test(q)
      ? 'PETROL'
      : /\blpg\b/.test(q)
        ? 'LPG'
        : /electric|\bkwh\b|\bmwh\b|\bgrid\b|scope 2/.test(q)
          ? 'GRID_ELEC'
          : null;

export function monthOf(q: string): string | undefined {
  const iso = /\b(20\d\d)-(0[1-9]|1[0-2])\b/.exec(q);
  if (iso) return `${iso[1]}-${iso[2]}`;
  const named = new RegExp(`\\b(${MONTHS.join('|')})\\s+(20\\d\\d)\\b`).exec(q);
  if (!named) return undefined;
  const m = String(MONTHS.indexOf(named[1]!) + 1).padStart(2, '0');
  return `${named[2]}-${m}`;
}

export function parseCalcRequest(question: string): CalcRequest | null {
  const q = question.toLowerCase();
  if (!/\bemissions?\b|tco2e|\bco2e?\b|carbon footprint/.test(q)) return null;
  const code = fuelOf(q);
  if (!code) return null;
  const amount =
    /(\d[\d,]*(?:\.\d+)?)\s*(kwh|mwh|gwh|litres?|liters?|kl)\b/.exec(q);
  const month = monthOf(q);
  if (!amount && !month) return null;
  const year = month
    ? Number(month.slice(0, 4))
    : Number(/\b(20\d\d)\b/.exec(q)?.[1]) || null;
  return {
    code,
    amount: amount?.[1]!.replace(/,/g, ''),
    unit:
      amount?.[2] === 'kwh'
        ? 'kWh'
        : amount?.[2] === 'mwh'
          ? 'MWh'
          : amount?.[2],
    month,
    year,
    region: /\bindia\b/.test(q) ? 'IN' : null,
  };
}
