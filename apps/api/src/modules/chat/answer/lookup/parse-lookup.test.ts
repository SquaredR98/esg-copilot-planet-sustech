import { describe, expect, it } from 'vitest';
import { parseLookup } from './parse-lookup.js';

const user = (content: string) => ({ role: 'user' as const, content });

// Questions from data/test_questions.jsonl.
describe('parseLookup', () => {
  it('N01 / N03: a factor, with or without year and region', () => {
    expect(
      parseLookup(
        'What is the India grid electricity factor for 2025 in our ' +
          'factor table?',
      ),
    ).toEqual({ kind: 'factor', code: 'GRID_ELEC', year: 2025, region: 'IN' });
    expect(
      parseLookup('What is the diesel emission factor in our factor table?'),
    ).toEqual({ kind: 'factor', code: 'DIESEL', year: null, region: null });
  });
  it('N05: a facility month', () => {
    expect(
      parseLookup('How much diesel did FAC-CHN use in February 2026?'),
    ).toMatchObject({
      kind: 'usage',
      field: 'diesel_litres',
      period: { mode: 'month', months: ['2026-02'] },
    });
  });
  it('F01 / F03: a follow-up borrows from the previous question', () => {
    expect(
      parseLookup('And for diesel?', [
        user('What is the India grid electricity factor for 2025?'),
      ]),
    ).toEqual({ kind: 'factor', code: 'DIESEL', year: 2025, region: 'IN' });
    expect(
      parseLookup('And in May 2025?', [
        user('How much electricity did FAC-PUNE use in April 2025?'),
      ]),
    ).toMatchObject({ kind: 'usage', period: { months: ['2025-05'] } });
  });
  it('U03: too vague -> clarify; policy questions -> not a lookup', () => {
    expect(parseLookup('What were the emissions?')?.kind).toBe('clarify');
    expect(
      parseLookup('Which grid factor do we use for an Indian facility?'),
    ).toBeNull();
    expect(
      parseLookup('What is our water target?', [
        user('What is the India grid electricity factor for 2025?'),
      ]),
    ).toBeNull();
  });
});
