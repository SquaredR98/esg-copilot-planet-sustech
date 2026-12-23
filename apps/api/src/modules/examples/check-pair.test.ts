/**
 * What: the checks an uploaded pair must pass (check-pair.ts).
 */
import { describe, expect, it } from 'vitest';
import { type Candidate, checkPair } from './check-pair.js';

const SOP: Candidate = {
  id: 'p_sop5',
  fileId: 'f_sop',
  fileName: 'ESG_Data_Collection_SOP.pdf',
  pageStart: 5,
  pageEnd: 5,
  text: 'Evidence files and the change log are kept for 8 years.',
};
const PAIR = {
  question: 'How long are evidence files kept?',
  answer: 'Evidence files are kept for 8 years.',
  source_file: SOP.fileName,
  page: 5,
  quote: SOP.text,
};
const check = (change: Partial<typeof PAIR>, seen = new Set<string>()) =>
  checkPair({ ...PAIR, ...change }, [SOP], seen);

describe('checkPair', () => {
  it('a pair whose quote is on the named page passes', () => {
    expect(check({})).toEqual({ passage: SOP });
    expect(check({ page: undefined })).toEqual({ passage: SOP });
  });

  it('wrong page, wrong file, invented quote', () => {
    expect(check({ page: 2 })).toEqual({
      reason: 'quote not found on that page',
    });
    expect(check({ source_file: 'Other.pdf' })).toMatchObject({
      reason: /not a trainable file/,
    });
    expect(check({ quote: 'Files are kept forever.' })).toMatchObject({
      reason: /quote not found/,
    });
  });

  it('a number the passage does not have', () => {
    expect(check({ answer: 'They are kept for 10 years.' })).toEqual({
      reason: 'number not in the passage',
    });
  });

  it('not a question, personal data, duplicate', () => {
    expect(check({ question: 'Evidence retention' })).toMatchObject({
      reason: /must end with/,
    });
    expect(
      check({ answer: 'Ask priya.sharma@example.com, kept 8 years.' }),
    ).toEqual({ reason: 'personal data' });
    const seen = new Set(['how long are evidence files kept']);
    expect(check({}, seen)).toEqual({ reason: 'duplicate' });
  });
});
