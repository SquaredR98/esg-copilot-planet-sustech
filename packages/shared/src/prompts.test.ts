import { describe, expect, it } from 'vitest';
import { isSmallTalk, parseModelReply } from './prompts.js';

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

describe('small talk', () => {
  it('greetings and thanks', () => {
    for (const s of ['Hi', 'hello there', 'Thanks!', 'thank you so much'])
      expect(isSmallTalk(s)).toBe(true);
  });
  it('real questions are not small talk', () => {
    expect(isSmallTalk('Hi, what does BRSR Principle 6 cover?')).toBe(false);
  });
});
