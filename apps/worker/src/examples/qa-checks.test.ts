import { describe, expect, it } from 'vitest';
import { normaliseQuestion } from '@esg/shared';
import { splitCount } from './generate-examples.js';
import { isQuestion, isStatement, reasonToDrop } from './qa-checks.js';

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
