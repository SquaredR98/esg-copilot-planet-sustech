import { describe, expect, it } from 'vitest';
import { buildTarget, needsThePassage, splitFor } from './examples.js';
import { NOT_FOUND_TEXT, OFF_TOPIC_TEXT, parseModelReply } from './prompts.js';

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
