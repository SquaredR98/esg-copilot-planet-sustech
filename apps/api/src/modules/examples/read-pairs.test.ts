/**
 * What: reading an uploaded pairs file (.jsonl / .csv) into pairs.
 */
import { describe, expect, it } from 'vitest';
import { parseCsv } from './parse-csv.js';
import { readPairs } from './read-pairs.js';

const PAIR = {
  question: 'How much diesel did Plant A use in FY2025-26?',
  answer: 'Plant A used 41,500 litres of diesel.',
  source_file: 'energy-note.md',
  quote: 'Plant A used 41,500 litres of diesel in FY2025-26',
  origin: 'uploaded',
};

describe('parseCsv', () => {
  it('handles commas, "" and line breaks inside quotes', () => {
    const text = 'a,b\r\n"Is it 8, or 10?","It is ""8"".\nYes."\n\n';
    expect(parseCsv(text)).toEqual([
      ['a', 'b'],
      ['Is it 8, or 10?', 'It is "8".\nYes.'],
    ]);
  });
});

describe('readPairs', () => {
  it('jsonl: one pair per line; a broken line is reported', () => {
    const text = `${JSON.stringify(PAIR)}\n\nnot json\n`;
    const rows = readPairs('pairs.jsonl', text);
    expect(rows[0]).toEqual({
      row: 1,
      pair: { ...PAIR, origin: undefined },
    });
    expect(rows[1]).toEqual({ row: 2, reason: 'not valid JSON' });
  });

  it('csv: header names the fields; empty page is "not given"', () => {
    const text =
      'question,answer,source_file,page,quote,split\n' +
      `"${PAIR.question}","${PAIR.answer}",energy-note.md,,` +
      `"${PAIR.quote}",test\n` +
      `"${PAIR.question}","${PAIR.answer}",energy-note.md,two,x,\n`;
    const [ok, bad] = readPairs('PAIRS.CSV', text);
    expect(ok).toMatchObject({ row: 1, pair: { page: undefined } });
    expect(ok).toMatchObject({ pair: { split: 'test' } });
    expect(bad).toEqual({ row: 2, reason: 'bad page' });
  });

  it('a missing field is named', () => {
    const { quote: _q, ...noQuote } = PAIR;
    const [r] = readPairs('p.jsonl', JSON.stringify(noQuote));
    expect(r).toEqual({ row: 1, reason: 'missing quote' });
  });

  it('other types -> 415; empty file -> 400', () => {
    expect(() => readPairs('p.txt', 'x')).toThrow(/jsonl or .csv/);
    expect(() => readPairs('p.jsonl', '\n\n')).toThrow(/no pairs/);
  });
});
