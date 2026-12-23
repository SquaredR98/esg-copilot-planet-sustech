/**
 * What: the answer text written so far in a half-finished
 *  JSON reply, while the model is still streaming. JSON.parse
 *  can't read it yet.
 * Called by: stream-answer.ts (step 3 of streaming)
 * Calls: splitSentences (shared/verify.ts)
 *
 * Example (real stream, qwen2.5:1.5b-instruct, 23 Dec 2026):
 *  answerSoFar('{\n "status": "answered",\n "answer": "Pune used 5,6')
 *      -> 'Pune used 5,6'
 */

import { splitSentences } from '@esg/shared';

// What each letter after a backslash means inside a JSON string
const ESCAPES: Record<string, string> = {
  n: '\n',
  t: '\t',
  r: '\r',
  b: '\b',
  f: '\f',
  '"': '"',
  '\\': '\\',
  '/': '/',
};

export function answerSoFar(raw: string): string {
  const start = /"answer"\s*:\s*"/.exec(raw);
  if (!start) return ''; // The answer has not started yet
  let out = '';
  let i = start.index + start[0].length;
  while (i < raw.length) {
    const ch = raw[i]!;
    if (ch === '"') break; // The closing quote: the answer is complete
    if (ch !== '\\') {
      out += ch;
      i += 1;
      continue;
    }
    const next = raw[i + 1];
    if (next === undefined) break; // stream cut after "\": wait for more
    if (next === 'u') {
      const hex = raw.slice(i + 2, i + 6);
      if (hex.length < 4) break; // "\u00" cut in half: wait for more
      out += String.fromCharCode(parseInt(hex, 16));
      i += 6;
      continue;
    }
    out += ESCAPES[next] ?? next;
    i += 2;
  }
  return out;
}

/**
 * The answer's sentences the model has finished writing. The last piece
 * may still be growing, so it waits until the answer's closing quote.
 * The schema lists status first, but Ollama does not force key order: the
 * v3 model writes "answer" first and "status" last (seen 23 Dec 2026). So
 * this streams while status is unknown, and stops once it is anything but
 * "answered". The final 'done' answer replaces what was streamed.
 */
export function finishedSentences(raw: string): string[] {
  const status = /"status"\s*:\s*"([a-z_]+)"/.exec(raw)?.[1];
  if (status && status !== 'answered') return [];
  const all = splitSentences(answerSoFar(raw));
  return answerClosed(raw) ? all : all.slice(0, -1);
}

/** True once the answer's closing quote has arrived (citations follow). */
function answerClosed(raw: string): boolean {
  return /"answer"\s*:\s*"(?:[^"\\]|\\.)*"/.test(raw);
}
