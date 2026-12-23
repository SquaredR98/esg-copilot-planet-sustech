import { describe, expect, it } from 'vitest';
import type { Hit } from '@esg/shared/db';
import { parseCalcRequest, type CalcRequest } from './parse-calc.js';
import { pickFactor } from './pick-factor.js';

// Questions from data/test_questions.jsonl.
describe('parseCalcRequest', () => {
  it('Q07: facility + month, grid electricity', () => {
    expect(
      parseCalcRequest(
        "What were Pune Plant's Scope 2 emissions in April 2025 " +
          '(location-based)?',
      ),
    ).toMatchObject({ code: 'GRID_ELEC', month: '2025-04', year: 2025 });
  });
  it('K02: amount and region in the question', () => {
    expect(
      parseCalcRequest(
        'How many tCO2e is 50,000 kWh of grid electricity in India in 2025?',
      ),
    ).toMatchObject({
      code: 'GRID_ELEC',
      amount: '50000',
      unit: 'kWh',
      year: 2025,
      region: 'IN',
    });
  });
  it('K03 and K04: diesel by amount, diesel by facility month', () => {
    expect(
      parseCalcRequest(
        'What are the emissions from burning 1,000 litres of diesel?',
      ),
    ).toMatchObject({ code: 'DIESEL', amount: '1000', year: null });
    expect(
      parseCalcRequest(
        "What were FAC-CHN's diesel emissions in February 2026?",
      ),
    ).toMatchObject({ code: 'DIESEL', month: '2026-02' });
  });
  it('not a calculation: no amount, no month, or no fuel', () => {
    for (const q of [
      'What is the difference between Scope 1 and Scope 2 emissions?',
      'What were the emissions?',
      'What were our Scope 3 emissions in FY2025-26?',
    ])
      expect(parseCalcRequest(q)).toBeNull();
  });
});

// The real rows of org01's emission_factors.csv (CSV row = rows).
const ELEC = 'unit: kgCO2e/kWh';
const ROWS: [string, string][] = [
  ['2', `factor_code: GRID_ELEC; region: IN; year: 2024; value: 0.72; ${ELEC}`],
  ['3', `factor_code: GRID_ELEC; region: IN; year: 2025; value: 0.71; ${ELEC}`],
  ['4', 'factor_code: DIESEL; region: GLOBAL; year: 2025; value: 2.68'],
];
const hits = ROWS.map(
  ([rows, text]) =>
    ({
      passage: { text, rows },
      file: { fileName: 'emission_factors.csv' },
    }) as unknown as Hit,
);
const req = (over: Partial<CalcRequest>): CalcRequest => ({
  code: 'GRID_ELEC',
  year: null,
  region: null,
  ...over,
});

describe('pickFactor', () => {
  it('the asked year: GRID_ELEC 2025 is 0.71, CSV row 3', () => {
    const p = pickFactor(hits, req({ year: 2025 }));
    expect(p !== 'ambiguous' && p?.factor).toMatchObject({ row: 3 });
    expect(p !== 'ambiguous' && p?.factor.value.toString()).toBe('0.71');
  });
  it('no 2026 diesel factor: the latest earlier year (2025)', () => {
    const p = pickFactor(hits, req({ code: 'DIESEL', year: 2026 }));
    expect(p !== 'ambiguous' && p?.factor.year).toBe(2025);
  });
  it('India grid without a year is ambiguous (2024 and 2025)', () => {
    expect(pickFactor(hits, req({ region: 'IN' }))).toBe('ambiguous');
  });
});
