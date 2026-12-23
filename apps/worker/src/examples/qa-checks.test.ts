import { describe, expect, it } from 'vitest';
import { normaliseQuestion } from '@esg/shared';
import { splitCount } from './generate-examples.js';
import {
  isQuestion,
  isStatement,
  namesTheRow,
  rowValueKeys,
  reasonToDrop,
} from './qa-checks.js';

// Cases are real teacher replies from the first run (23 Dec).
describe('isStatement', () => {
  const q = 'What is the definition of an associate company?';
  it('drops the question echoed back', () => {
    expect(
      isStatement(
        q,
        'A sustainability analyst would ask: ' +
          "'What is the definition of an associate company?'",
      ),
    ).toBe(false);
  });
  it('drops an answer that is itself a question', () => {
    expect(
      isStatement(
        'What is the total number of employees?',
        'How many total employees does the entity have?',
      ),
    ).toBe(false);
  });
  it('keeps a real answer', () => {
    expect(
      isStatement(
        'What was the total electricity consumed in FY2025-26?',
        'The total electricity consumed across both plants was 12,480 MWh.',
      ),
    ).toBe(true);
  });
});

describe('isQuestion', () => {
  it('drops a cut-off question (real case)', () => {
    expect(isQuestion('What does the BRS')).toBe(false);
  });
  it('keeps a whole question', () => {
    expect(isQuestion('What are Scope 1 emissions under GRI 305?')).toBe(true);
  });
});

describe('reasonToDrop', () => {
  const note =
    'Total electricity consumed across both plants was 12,480 MWh in ' +
    'FY2025-26, of which 3,120 MWh came from rooftop solar.';
  const reply = {
    question:
      'What was the total electricity consumed across both plants ' +
      'in FY2025-26?',
    answer:
      'Total electricity consumed across both plants in FY2025-26 ' +
      'was 12,480 MWh.',
    quote: 'Total electricity consumed across both plants was 12,480 MWh',
  };
  it('keeps a good reply', () => {
    expect(reasonToDrop(reply, note, new Set())).toBeNull();
  });
  it('drops a question the version already has (the 23 Dec duplicate)', () => {
    const seen = new Set([normaliseQuestion(reply.question)]);
    expect(reasonToDrop(reply, note, seen)).toBe('duplicate');
  });
  it('drops a quote that is not in the passage', () => {
    const bad = { ...reply, quote: 'electricity was 99,999 MWh' };
    expect(reasonToDrop(bad, note, new Set())).toBe('quote not in passage');
  });
  it('drops an answer that adds commas to a row number', () => {
    // real v11 example; its row says waste_kg: 36420
    const row =
      'facility_code: FAC-CHN; month: 2025-06; electricity_kwh: 389030; ' +
      'waste_kg: 36420';
    const qa = {
      question: 'What is the waste kg for FAC-CHN in 2025-06?',
      answer: 'The waste kg for FAC-CHN in June 2025 is 36,420 kilograms.',
      quote: 'waste_kg: 36420',
    };
    expect(reasonToDrop(qa, row, new Set())).toBe('number not as in passage');
    const copied = {
      ...qa,
      answer: 'FAC-CHN produced 36420 kg of waste in June 2025.',
    };
    expect(reasonToDrop(copied, row, new Set())).toBeNull();
  });
  it('no reply -> no usable fact', () => {
    expect(reasonToDrop(null, note, new Set())).toBe('no usable fact');
  });
});

describe('splitCount', () => {
  it('70 / 20 / 10', () => {
    expect(splitCount(40)).toEqual({ qa: 28, notFound: 8, refuse: 4 });
    expect(splitCount(20)).toEqual({ qa: 14, notFound: 4, refuse: 2 });
  });
});

// Real rows and teacher questions from the org01 v11 run (23 Dec).
describe('namesTheRow', () => {
  const chn =
    'facility_code: FAC-CHN; month: 2025-08; electricity_kwh: 425370; ' +
    'diesel_litres: 8940; water_kl: 6430; waste_kg: 38560';
  const del =
    'facility_code: FAC-DEL; name: Delhi Office; city: Delhi; ' +
    'type: Office; floor_area_m2: 1600';
  it('drops a row question that does not say which facility', () => {
    const q = 'How much electricity did the facility consume in August 2025?';
    expect(namesTheRow(q, chn)).toBe(false);
  });
  it('drops a row question with only the year (which month?)', () => {
    const q = 'What is the electricity_kwh for FAC-CHN in 2025?';
    expect(namesTheRow(q, chn)).toBe(false);
  });
  it('keeps a row question with the code or the name', () => {
    const q = 'How much diesel did FAC-CHN use in August 2025?';
    expect(namesTheRow(q, chn)).toBe(true);
    expect(
      namesTheRow('What is the floor area of the Delhi Office?', del),
    ).toBe(true);
  });
  it('lets ordinary text through', () => {
    const sop =
      'Monthly data must be entered in the ESG platform by the ' +
      '7th working day; late entries need the site head: sign-off.';
    expect(namesTheRow('When must monthly data be entered?', sop)).toBe(true);
  });
});

describe('rowValueKeys', () => {
  it('lists the columns worth a question (real Monthly_Data row)', () => {
    const row =
      'facility_code: FAC-CHN; month: 2025-08; electricity_kwh: 425370; ' +
      'diesel_litres: 8940; water_kl: 6430; waste_kg: 38560';
    expect(rowValueKeys(row)).toEqual([
      'electricity_kwh',
      'diesel_litres',
      'water_kl',
      'waste_kg',
    ]);
  });
});
