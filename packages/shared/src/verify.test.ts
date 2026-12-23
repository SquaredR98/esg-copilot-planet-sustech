import { describe, expect, it } from 'vitest';
import {
  bestQuote,
  checkSupport,
  quoteInPassage,
  sentenceSupported,
  splitSentences,
} from './verify.js';

describe('quote verification (Rule 1)', () => {
  const passage =
    'Scope 2 accounts for GHG emissions from the gener-\n' +
    'ation of purchased electricity consumed by the company.';
  it('accepts exact quote across a PDF line break', () => {
    expect(
      quoteInPassage(
        'emissions from the generation of purchased electricity',
        passage,
      ),
    ).toBe(true);
  });
  it('rejects a fabricated quote', () => {
    expect(
      quoteInPassage('Scope 2 includes all supplier emissions', passage),
    ).toBe(false);
  });
});

describe('answer support (real cases, 23 Dec)', () => {
  const note =
    'Total electricity consumed across both plants was 12,480 MWh in ' +
    'FY2025-26, of which 3,120 MWh came from rooftop solar.';

  it('keeps a sentence the passage backs', () => {
    expect(
      sentenceSupported(
        'Total electricity consumed across both plants was 12,480 MWh. [1]',
        note,
      ),
    ).toBe(true);
  });

  it('drops a sentence with a number the passage does not have', () => {
    // the model invented this for "water at the Pune plant in 2019"
    expect(
      sentenceSupported(
        'The water consumption at the Pune plant in 2019 was 1,200 kilolitres.',
        note,
      ),
    ).toBe(false);
  });

  it('splits kept and dropped sentences', () => {
    const r = checkSupport(
      'The plants used 12,480 MWh in FY2025-26. Wind gave 900 MWh.',
      [note],
    );
    expect(r.kept).toEqual(['The plants used 12,480 MWh in FY2025-26.']);
    expect(r.dropped).toEqual(['Wind gave 900 MWh.']);
  });

  it('a citation after the full stop stays with its sentence', () => {
    expect(splitSentences('Used 12,480 MWh. [1] Pune used 900 kL.')).toEqual([
      'Used 12,480 MWh. [1]',
      'Pune used 900 kL.',
    ]);
    expect(splitSentences('A is 1 [1]. B is 2 [2][3]. C.')).toEqual([
      'A is 1 [1].',
      'B is 2 [2][3].',
      'C.',
    ]);
  });

  it('bestQuote returns a real sentence of the passage', () => {
    const q = bestQuote('Solar gave 3,120 MWh.', note);
    expect(quoteInPassage(q, note)).toBe(true);
  });
});
