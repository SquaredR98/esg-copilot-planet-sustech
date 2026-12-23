/**
 * What: not_found examples: a qa question asked again, but with the file
 *   that answers it removed from the sources. The model learns to say
 *   "not found" instead of guessing.
 * Called by: generate-examples.ts, with the questions make-qa.ts kept.
 *
 * Skipped when another file also holds the quote (e.g. GRI repeats BRSR
 *   text): then the answer IS in the sources, and "not found" would teach
 *   the wrong thing. Real, org01 v3: 8 tried, 7 kept, 1 dropped
 *   'answer also in another file'.
 * Its split key differs from its qa twin ('<question> #not_found'), so
 *   the pair is not always in the same split.
 */
import { buildMessages, buildTarget, quoteInPassage } from '@esg/shared';
import { search, toPromptPassage } from '@esg/shared/db';
import { splitFor } from '@esg/shared';
import { baseRow, type ExampleRow, type GenContext } from './context.js';
import type { MadeQa } from './make-qa.js';

export async function makeNotFound(ctx: GenContext, from: MadeQa[]) {
  const rows: ExampleRow[] = [];
  for (const { question, p, quote } of from) {
    ctx.progress.tried();
    const hits = (await search(ctx.scope, question, 12))
      .filter((h) => h.passage.fileId !== p.fileId)
      .slice(0, 6);
    if (hits.some((h) => quoteInPassage(quote, h.passage.text)))
      ctx.progress.drop('answer also in another file');
    else {
      rows.push({
        ...baseRow(ctx, 'not_found', question),
        split: splitFor(`${question} #not_found`),
        answer: '',
        contextIds: hits.map((h) => h.passage.id),
        prompt: buildMessages(question, hits.map(toPromptPassage)),
        target: buildTarget({ kind: 'not_found', answer: '' }),
      });
      ctx.progress.kept();
    }
    await ctx.progress.save();
  }
  return rows;
}
