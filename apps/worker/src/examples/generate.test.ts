import { describe, expect, it } from 'vitest';
import { isQuestion, isStatement } from './generate.js';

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
