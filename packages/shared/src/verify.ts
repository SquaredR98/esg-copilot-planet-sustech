/**
 * Rule 1: before an answer is shown, every cited quote must really exist in the
 * passage it claims to come from. Exact match after normalisation; a small
 * fuzzy tolerance covers PDF extraction noise (hyphenation, odd spacing), never
 * paraphrase.
 */
import { distance } from 'fastest-levenshtein';

export const MIN_QUOTE_CHARS = 12;
export const MAX_EDIT_RATIO = 0.08; // up to 8% character edits

export function normalise(s: string): string {
  return s
    .normalize('NFKC')
    .replace(/­/g, '') // soft hyphen
    .replace(/-\s*\n\s*/g, '') // word split across lines
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function quoteInPassage(quote: string, passageText: string): boolean {
  const q = normalise(quote);
  const p = normalise(passageText);
  if (q.length < MIN_QUOTE_CHARS) return false;
  if (p.includes(q)) return true;
  // Slide a quote-sized window over the passage, starting at word boundaries
  const maxEdits = Math.floor(q.length * MAX_EDIT_RATIO);
  for (let i = 0; i <= Math.max(0, p.length - q.length); i++) {
    if (i > 0 && p[i - 1] !== ' ') continue;
    if (distance(q, p.slice(i, i + q.length)) <= maxEdits) return true;
  }
  return false;
}

/**
 * Rule 2: every SENTENCE of the answer must be backed by the verified passages,
 * not just the quotes. A sentence is kept when:
 *  - every number in it appears in the passages (no invented figures), and
 *  - at least MIN_WORD_SUPPORT of its meaningful words appear there.
 * Catches the model summarising passages it never cited, or adding facts.
 */
export const MIN_WORD_SUPPORT = 0.6;

// Words that carry no fact; ignored when measuring support.
const FILLER = new Set(
  (
    'the a an and or of to in on for with by from as at is are was were be ' +
    'been has have had this that these those it its their there which who ' +
    'what when where how also should must shall can may such any all each ' +
    'other than into about under per not only more most some'
  ).split(' '),
);

const numbersIn = (s: string) =>
  (s.match(/\d[\d,.]*/g) ?? []).map((n) => n.replace(/[,.]+$/, ''));
const wordsIn = (s: string) =>
  (s.match(/[a-z][a-z-]+/g) ?? []).filter(
    (w) => w.length > 2 && !FILLER.has(w),
  );

/**
 * Split an answer into sentences. A citation written after the full stop
 * stays with its sentence:
 *   'Used 12,480 MWh. [1] Pune used 900 kL.'
 *   -> ['Used 12,480 MWh. [1]', 'Pune used 900 kL.']
 * (Without that, the two were one "sentence", and the invented 900 got the
 * true first half removed too.)
 */
export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?](?:\s*\[\d+\])*)\s+(?=[A-Z0-9"“(])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Share of the sentence's meaningful words found in the passage (0..1), or -1
 * when a number in the sentence is missing from the passage.
 */
export function wordSupport(sentence: string, passage: string): number {
  const s = normalise(sentence.replace(/\[\d+\]/g, ''));
  const p = normalise(passage);
  const pNumbers = p.replace(/,/g, '');
  if (numbersIn(s).some((n) => !pNumbers.includes(n.replace(/,/g, ''))))
    return -1;
  const words = wordsIn(s);
  if (words.length === 0) return 1; // e.g. "Yes."
  return words.filter((w) => p.includes(w)).length / words.length;
}

export function sentenceSupported(sentence: string, passages: string): boolean {
  return wordSupport(sentence, passages) >= MIN_WORD_SUPPORT;
}

/** Split the answer into sentences backed by the passages, and the rest. */
export function checkSupport(answer: string, passages: string[]) {
  const all = passages.join('\n');
  const kept: string[] = [];
  const dropped: string[] = [];
  for (const s of splitSentences(answer))
    (sentenceSupported(s, all) ? kept : dropped).push(s);
  return { kept, dropped };
}

export const MAX_QUOTE_CHARS = 300;

/**
 * The sentence of the passage that best backs `claim`, copied from the passage
 * itself (so it is a real quote by construction). Shown as the citation.
 */
export function bestQuote(claim: string, passage: string): string {
  const flat = passage.replace(/\s+/g, ' ').trim();
  let best = '';
  let bestScore = -1;
  for (const s of splitSentences(flat)) {
    const score = wordSupport(claim, s);
    if (score > bestScore) [best, bestScore] = [s, score];
  }
  if (best.length <= MAX_QUOTE_CHARS) return best;
  const cut = best.slice(0, MAX_QUOTE_CHARS);
  return cut.slice(0, cut.lastIndexOf(' ')); // still a real substring
}
