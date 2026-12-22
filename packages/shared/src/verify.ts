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
