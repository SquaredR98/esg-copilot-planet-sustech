import { describe, expect, it } from 'vitest';
import {
  computeEmissions,
  FactorNotFound,
  loadFactors,
  lookupFactor,
  percentChange,
  UnitMismatch,
} from './calc.js';
import { hashPassword, verifyPassword } from './password.js';
import { maskPii } from './pii.js';
import { buildTarget, needsThePassage, splitFor } from './examples.js';
import {
  isSmallTalk,
  NOT_FOUND_TEXT,
  OFF_TOPIC_TEXT,
  parseModelReply,
} from './prompts.js';
import {
  bestQuote,
  checkSupport,
  quoteInPassage,
  sentenceSupported,
  splitSentences,
} from './verify.js';

const factors = loadFactors();

describe('calc (Rule 2)', () => {
  it('matches the assignment example: 120,000 kWh x 0.71 = 85.2 t', () => {
    const r = computeEmissions(
      120_000,
      'kWh',
      lookupFactor('GRID_ELEC', 'IN', 2025, factors),
    );
    expect(r.kgCo2e).toBe('85200');
    expect(r.tCo2e).toBe('85.200');
  });
  it('converts MWh', () => {
    expect(
      computeEmissions(
        50,
        'MWh',
        lookupFactor('GRID_ELEC', 'IN', 2025, factors),
      ).tCo2e,
    ).toBe('35.500');
  });
  it('falls back to GLOBAL region', () => {
    const f = lookupFactor('DIESEL', 'IN', 2025, factors);
    expect(f.region).toBe('GLOBAL');
    expect(computeEmissions(1000, 'litres', f).tCo2e).toBe('2.680');
  });
  it('throws instead of guessing', () => {
    expect(() => lookupFactor('GRID_ELEC', 'US', 2025, factors)).toThrow(
      FactorNotFound,
    );
  });
  it('rejects unit mismatch and negatives', () => {
    const f = lookupFactor('DIESEL', null, 2025, factors);
    expect(() => computeEmissions(10, 'kWh', f)).toThrow(UnitMismatch);
    expect(() => computeEmissions(-1, 'litre', f)).toThrow(RangeError);
  });
  it('percent change', () => expect(percentChange(200, 150)).toBe('-25.00'));
});

describe('pii masking', () => {
  it('masks email and phone', () => {
    const r = maskPii(
      'Contact Ramesh at ramesh.k@vendor.com or +91 98765 43210.',
    );
    expect(r.text).not.toContain('ramesh.k@vendor.com');
    expect(r.text).not.toContain('98765');
    expect(r.counts).toEqual({ EMAIL: 1, PHONE: 1 });
  });
  it('leaves years and amounts alone', () => {
    const r = maskPii('In FY2025-26 we used 120,000 kWh; factor 0.71 (2025).');
    expect(r.text).toContain('120,000');
    expect(r.counts).toEqual({});
  });
  // real false positive from GRI_BRSR_Linkage.pdf page 17
  it('leaves GRI disclosure codes alone', () => {
    const s =
      'GRI 413: Local Communities 2016 413-1-a-viii; ' +
      'GRI 2: General Disclosures 2021 Disclosure 2-25-b';
    expect(maskPii(s)).toEqual({ text: s, counts: {} });
  });
  it('leaves other number runs alone', () => {
    const s =
      'Reporting years 2024 2025 1200 45; ' +
      'disclosures 305-1, 305-2; total 1,98,76,543 kWh.';
    expect(maskPii(s)).toEqual({ text: s, counts: {} });
  });
  // real case from GRI_BRSR_Linkage.pdf page 123
  it('masks an international number', () => {
    const r = maskPii('Telephone: +31(0) 20 531 00 00 Email: info@example.org');
    expect(r.text).toBe('Telephone: [PHONE] Email: [EMAIL]');
    expect(r.counts).toEqual({ PHONE: 1, EMAIL: 1 });
  });
  it('masks a labelled number without +, keeping the label', () => {
    expect(maskPii('Ph: 022 2659 8100').text).toBe('Ph: [PHONE]');
    expect(maskPii('Mobile No. - 98765 43210').text).toBe(
      'Mobile No. - [PHONE]',
    );
  });
  it('masks a bare 10-digit Indian mobile', () => {
    expect(maskPii('Call 9876543210 or 98765-43210 today').text).toBe(
      'Call [PHONE] or [PHONE] today',
    );
  });
});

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

describe('model reply parsing (forced JSON)', () => {
  it('accepts a reply of the right shape', () => {
    const raw = JSON.stringify({
      status: 'answered',
      answer: 'Scope 1 is direct emissions [1].',
      citations: [{ source: 1, quote: 'owned or controlled by the entity' }],
    });
    expect(parseModelReply(raw)?.citations[0]?.source).toBe(1);
  });

  it('returns null for text that is not JSON', () => {
    expect(parseModelReply('NOT_FOUND')).toBeNull();
  });

  it('returns null for an unknown status', () => {
    const raw = '{"status": "maybe", "answer": "", "citations": []}';
    expect(parseModelReply(raw)).toBeNull();
  });

  it('returns null when citations are missing', () => {
    expect(parseModelReply('{"status": "answered", "answer": "x"}')).toBeNull();
  });
});

describe('password hashing (demo login)', () => {
  it('accepts the right password and rejects a wrong one', async () => {
    const h = await hashPassword('correct horse battery');
    expect(await verifyPassword('correct horse battery', h)).toBe(true);
    expect(await verifyPassword('correct horse batterz', h)).toBe(false);
  });

  it('gives the same password a different hash each time (salt)', async () => {
    const [a, b] = [await hashPassword('same'), await hashPassword('same')];
    expect(a).not.toBe(b);
    expect(a.startsWith('scrypt$16384$8$1$')).toBe(true);
  });

  it('returns false for a broken stored value', async () => {
    expect(await verifyPassword('x', 'not-a-hash')).toBe(false);
  });
});

describe('training examples', () => {
  it('qa target is a reply chat accepts, citing the right source', () => {
    const t = buildTarget({
      kind: 'qa',
      answer: 'It used 12,480 MWh.',
      sourceNo: 3,
      quote: 'was 12,480 MWh',
    });
    expect(parseModelReply(t)).toEqual({
      status: 'answered',
      answer: 'It used 12,480 MWh. [3]',
      citations: [{ source: 3, quote: 'was 12,480 MWh' }],
    });
  });

  it('not_found and refuse use the fixed texts and no citations', () => {
    expect(
      parseModelReply(buildTarget({ kind: 'not_found', answer: '' })),
    ).toEqual({ status: 'not_found', answer: NOT_FOUND_TEXT, citations: [] });
    expect(
      parseModelReply(buildTarget({ kind: 'refuse', answer: '' })),
    ).toEqual({ status: 'off_topic', answer: OFF_TOPIC_TEXT, citations: [] });
  });

  it('qa without a source or quote is refused', () => {
    expect(() => buildTarget({ kind: 'qa', answer: 'x' })).toThrow(
      'qa needs sourceNo + quote',
    );
  });

  it('split is stable and ignores case, spaces and the question mark', () => {
    const a = splitFor('What is Scope 1?');
    expect(splitFor('  what is   scope 1 ')).toBe(a);
    const tests = Array.from({ length: 1000 }, (_, i) => `q${i}`).filter(
      (q) => splitFor(q) === 'test',
    ).length;
    expect(tests).toBeGreaterThan(60); // about 10%
    expect(tests).toBeLessThan(140);
  });

  it('spots questions that only make sense with the passage', () => {
    expect(needsThePassage('What does the passage say about water?')).toBe(
      true,
    );
    expect(needsThePassage('What does BRSR Principle 6 cover?')).toBe(false);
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

describe('small talk', () => {
  it('greetings and thanks', () => {
    for (const s of ['Hi', 'hello there', 'Thanks!', 'thank you so much'])
      expect(isSmallTalk(s)).toBe(true);
  });
  it('real questions are not small talk', () => {
    expect(isSmallTalk('Hi, what does BRSR Principle 6 cover?')).toBe(false);
  });
});
