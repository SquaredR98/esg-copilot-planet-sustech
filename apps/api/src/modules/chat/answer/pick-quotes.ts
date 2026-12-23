/**
 * What: step 5 of answering: the quote shown under each source.
 *   The model's own quote if it really is in that passage (quoteInPassage:
 *   spacing, case and curly quotes ignored, plus a few typo-sized edits for
 *   PDF text, see MAX_EDIT_RATIO in shared/verify.ts); otherwise the passage
 *   sentence closest to the answer sentence (bestQuote, shared/verify.ts).
 *   Either way the quote is real text from the file: the user can open the
 *   page and find it.
 * Called by: answer-question.ts.
 * Calls: quoteInPassage, bestQuote (shared/verify.ts).
 *
 * Example: (real)
 *   kept [{ sourceNo: 1, … }] + the model's citation for source 1, which
 *   is an exact copy of the passage
 *   -> Map { 1 => 'Total electricity consumed across both plants was
 *        12,480 MWh in FY2025-26, of which 3,120 MWh came from rooftop
 *        solar.' }
 *   The model's quotes for sources 2 and 3 are dropped: no kept sentence
 *   uses those sources.
 */
import { bestQuote, type ModelReply, quoteInPassage } from '@esg/shared';
import type { Hit } from '@esg/shared/db';
import type { CheckedSentence } from './check-sentences.js';

/** source no -> quote, for every source a kept sentence uses. */
export function pickQuotes(
  kept: CheckedSentence[],
  citations: ModelReply['citations'],
  hits: Hit[],
): Map<number, string> {
  const fromModel = exactModelQuotes(citations, hits);
  const quotes = new Map<number, string>();
  for (const s of kept) {
    if (quotes.has(s.sourceNo)) continue; // first sentence decides
    const text = hits[s.sourceNo - 1]!.passage.text;
    quotes.set(
      s.sourceNo,
      fromModel.get(s.sourceNo) ?? bestQuote(s.text, text),
    );
  }
  return quotes;
}

/** The model's quotes that really are in the passage they name. */
function exactModelQuotes(citations: ModelReply['citations'], hits: Hit[]) {
  const ok = new Map<number, string>();
  for (const c of citations) {
    const hit = hits[c.source - 1];
    if (hit && quoteInPassage(c.quote, hit.passage.text))
      ok.set(c.source, c.quote);
  }
  return ok;
}
