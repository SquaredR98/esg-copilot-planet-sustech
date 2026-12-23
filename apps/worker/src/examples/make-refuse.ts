/**
 * What: refuse examples: off-topic questions ('Give me a recipe for butter
 *   chicken.') with whatever sources search finds, as in real chat. The
 *   model learns to decline politely (OFF_TOPIC_TEXT).
 * Called by: generate-examples.ts. Questions: OFF_TOPIC_QUESTIONS
 *   (packages/shared/src/examples.ts, 12 of them).
 * Example (real, org01 v3): 4 asked, 4 kept (never dropped).
 */
import { buildMessages, buildTarget, OFF_TOPIC_QUESTIONS } from '@esg/shared';
import { search, toPromptPassage } from '@esg/shared/db';
import { baseRow, type ExampleRow, type GenContext } from './context.js';

export async function makeRefuse(ctx: GenContext, n: number) {
  const rows: ExampleRow[] = [];
  for (const q of OFF_TOPIC_QUESTIONS.slice(0, n)) {
    ctx.progress.tried();
    const hits = await search(ctx.scope, q);
    rows.push({
      ...baseRow(ctx, 'refuse', q),
      answer: '',
      contextIds: hits.map((h) => h.passage.id),
      prompt: buildMessages(q, hits.map(toPromptPassage)),
      target: buildTarget({ kind: 'refuse', answer: '' }),
    });
    ctx.progress.kept();
    await ctx.progress.save();
  }
  return rows;
}
