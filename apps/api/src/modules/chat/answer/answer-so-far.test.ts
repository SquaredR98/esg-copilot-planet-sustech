import { describe, expect, it } from 'vitest';
import { answerSoFar, finishedSentences } from './answer-so-far.js';

describe('answerSoFar', () => {
  it('nothing yet before the answer starts', () => {
    expect(answerSoFar('{\n  "status": "answ')).toBe('');
  });

  it('half an answer -> the text so far', () => {
    const raw = '{\n  "status": "answered",\n  "answer": "Pune used 5,6';
    expect(answerSoFar(raw)).toBe('Pune used 5,6');
  });

  it('complete reply: stops at the closing quote', () => {
    const raw =
      '{"status":"answered","answer":"Pune used 5,670 kL. [1]",' +
      '"citations":[]}';
    expect(answerSoFar(raw)).toBe('Pune used 5,670 kL. [1]');
  });

  it('an escaped quote is text, not the end', () => {
    expect(answerSoFar('{"answer":"The \\"SOP\\" says')).toBe('The "SOP" says');
  });

  it('stream cut right after a backslash -> wait for more', () => {
    expect(answerSoFar('{"answer":"Used 5 kL \\')).toBe('Used 5 kL ');
  });

  it('\\u escape: whole -> the character; cut in half -> wait', () => {
    expect(answerSoFar('{"answer":"caf\\u00e9')).toBe('café');
    expect(answerSoFar('{"answer":"caf\\u00')).toBe('caf');
  });
});

describe('finishedSentences', () => {
  it('not "answered" -> nothing streamed', () => {
    const raw = '{"status":"not_found","answer":"No. Nothing here. Really.';
    expect(finishedSentences(raw)).toEqual([]);
  });

  it('a finished sentence goes, the growing one waits', () => {
    const raw = '{"status":"answered","answer":"Pune used 5,670 kL. [1] It rec';
    expect(finishedSentences(raw)).toEqual(['Pune used 5,670 kL. [1]']);
  });

  it('only half a sentence -> nothing yet', () => {
    const raw = '{"status":"answered","answer":"Pune used 5,6';
    expect(finishedSentences(raw)).toEqual([]);
  });

  it('answer closed -> the last sentence goes too, before citations', () => {
    const raw =
      '{"status":"answered","answer":"Pune used 5,670 kL. [1] It ' +
      'recycled 1,200 kL. [1]","citations":[{"source":1,"quote":"Th';
    expect(finishedSentences(raw)).toEqual([
      'Pune used 5,670 kL. [1]',
      'It recycled 1,200 kL. [1]',
    ]);
  });

  it('answer before status (how v3 writes it) -> streamed', () => {
    const raw = '{"answer":"The Facility Data Owner enters data. The Si';
    expect(finishedSentences(raw)).toEqual([
      'The Facility Data Owner enters data.',
    ]);
  });
});
