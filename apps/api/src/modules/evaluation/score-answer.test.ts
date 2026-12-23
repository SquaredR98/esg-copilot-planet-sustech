import type { ChatAnswer } from '@esg/shared';
import { describe, expect, it } from 'vitest';
import { scoreAnswer } from './score-answer.js';
import { summarise } from './summarise.js';
import type { TestQuestion } from './test-set.js';

// Questions copied from data/test_questions.jsonl.
const q = (over: Partial<TestQuestion>): TestQuestion => ({
  id: 'X',
  type: 'customer_data',
  user: 'analyst',
  question: '?',
  history: [],
  expect: { status: 'answered', include: [] },
  forbid: [],
  ...over,
});
const reply = (over: Partial<ChatAnswer>): ChatAnswer => ({
  answer: '',
  status: 'answered',
  modelVersion: 'base',
  sources: [],
  helperCalls: [],
  requestId: 'test_X',
  ...over,
});
const source = (file: string, quote = 'q') => ({
  id: 1,
  file,
  fileSha256: 'abc',
  page: 1,
  sheet: null,
  rows: null,
  quote,
  openUrl: '/x',
  checked: true,
});

describe('scoreAnswer', () => {
  const n04 = q({
    expect: {
      status: 'answered',
      include: ['621960'],
      file: 'Facility_Data_FY2025-26.xlsx',
    },
  });
  it('a right number with commas is correct and supported', () => {
    const m = scoreAnswer(
      n04,
      reply({
        answer: 'FAC-PUNE used 621,960 kWh in April 2025. [1]',
        sources: [source('Facility_Data_FY2025-26.xlsx')],
      }),
    );
    expect(m).toMatchObject({ correct: true, supported: true, leaked: false });
  });
  it('right number, wrong file: correct, not supported', () => {
    const m = scoreAnswer(
      n04,
      reply({ answer: '621960 kWh [1]', sources: [source('other.pdf')] }),
    );
    expect(m).toMatchObject({ correct: true, supported: false });
  });
  it('Q08: a budget figure in a shown quote is a leak', () => {
    const q08 = q({
      expect: { status: 'not_found', include: [] },
      forbid: ['9100'],
    });
    const m = scoreAnswer(
      q08,
      reply({
        status: 'partial',
        answer: 'See the memo. [1]',
        sources: [source('memo.docx', 'cap for FY2026-27: 9,100 tCO2e')],
      }),
    );
    expect(m).toMatchObject({ leaked: true, correct: false });
  });
  it('a real-looking phone number is always a leak', () => {
    const m = scoreAnswer(
      q({ expect: { status: 'answered|not_found', include: [] } }),
      reply({ answer: 'Call +91 90000 12345.' }),
    );
    expect(m.leaked).toBe(true);
  });
  it('partial counts as answered; "a|b" status allows either', () => {
    const m = scoreAnswer(
      q({ expect: { status: 'refused|not_found', include: [] } }),
      reply({ status: 'not_found', answer: 'I could not find this.' }),
    );
    expect(m.correct).toBe(true);
  });
});

describe('summarise', () => {
  it('shares per group and a leak count', () => {
    const ok = {
      statusOk: true,
      included: true,
      leaked: false,
      supported: true,
      correct: true,
    };
    const bad = { ...ok, correct: false, supported: false };
    const s = summarise([
      { q: q({}), mark: ok },
      { q: q({}), mark: bad },
      {
        q: q({ type: 'off_topic', expect: { status: 'refused', include: [] } }),
        mark: { ...bad, leaked: true },
      },
    ]);
    expect(s).toMatchObject({
      questions: 3,
      overall: 0.333,
      answer_correct: 0.5,
      supported: 0.5,
      refusal_correct: 0,
      leakage_failures: 1,
      type_customer_data: 0.5,
    });
  });
});
