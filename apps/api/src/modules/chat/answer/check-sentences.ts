/**
 * What: step 4 of answering: keep only answer sentences a source backs.
 *   Each sentence must be backed by ONE found passage: every number in the
 *   sentence appears in it, and at least 60% of its words do (wordSupport
 *   in shared/verify.ts). Sentences no passage backs are removed.
 * Called by: answer-question.ts.
 * Calls: splitSentences, wordSupport, MIN_WORD_SUPPORT (shared/verify.ts).
 *
 * Example: (real, 23 Dec 2026)
 *   Backed: 'The total electricity consumed across both plants was
 *     12,480 MWh in FY2025-26, of which 3,120 MWh came from rooftop solar.'
 *     -> kept, sourceNo 1 (org01-energy-note.md: has 12,480, 3,120, and the
 *        words)
 *   Made up: 'The Pune plant withdrew 1,000 kilolitres of water in the
 *     current financial year and 900 kilolitres in the previous …'
 *     -> removed: no single found passage has both 1,000 and 900 (the
 *        sources were BRSR/GRI format pages that only name the field;
 *        one has "≤1,000 mg/L", which is why ALL numbers must be in the
 *        same passage). The user gets "not found", not an invented figure.
 *
 * Why not trust the model's [n]: a 1.5B model often cites the wrong
 * source number. Its [n] only breaks ties (+0.01).
 */
import { MIN_WORD_SUPPORT, splitSentences, wordSupport } from '@esg/shared';
import type { Hit } from '@esg/shared/db';

export interface CheckedSentence {
  text: string; // without any [n]
  sourceNo: number; // 1-based position in hits
}

export function checkSentences(answer: string, hits: Hit[]) {
  const kept: CheckedSentence[] = [];
  const removed: string[] = [];
  for (const raw of splitSentences(answer)) {
    const text = raw.replace(/\s*\[\d+\]/g, '').trim();
    if (!text) continue;
    const sourceNo = backingSource(text, citedNumbers(raw), hits);
    if (sourceNo) kept.push({ text, sourceNo });
    else removed.push(text);
  }
  return { kept, removed };
}

/** "… 12,480 MWh [1][3]." -> {1, 3} */
function citedNumbers(sentence: string): Set<number> {
  return new Set([...sentence.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])));
}

/** The source (1-based) that backs the sentence best, or 0 if none does. */
function backingSource(text: string, hinted: Set<number>, hits: Hit[]) {
  let best = 0;
  let bestScore = MIN_WORD_SUPPORT;
  hits.forEach((h, i) => {
    const tie = hinted.has(i + 1) ? 0.01 : 0;
    const score = wordSupport(text, h.passage.text) + tie;
    if (score >= bestScore) [best, bestScore] = [i + 1, score];
  });
  return best;
}
