/**
 * What: refuse examples: off-topic questions ('Give me a recipe for butter
 *   chicken.'). Each question gives TWO examples, because chat can ask
 *   the model either way:
 *   - with whatever sources search found (the question passed the
 *     relevance gate, e.g. 'What is the capital of France?' scored 0.646)
 *   - with NO sources (nothing was close: chat then asks the model only
 *     whether it is off topic, e.g. the football question scored 0.529)
 *   The model learns to decline politely (OFF_TOPIC_TEXT) in both cases.
 * Called by: generate-examples.ts. Questions: OFF_TOPIC_QUESTIONS
 *   (packages/shared/src/examples.ts, 12 of them).
 * Example: n = 8 -> 16 examples; both copies of a question share its
 *   train/test split (the split comes from the question).
 */
import { buildMessages, buildTarget, OFF_TOPIC_QUESTIONS } from '@esg/shared';
import { search, toPromptPassage } from '@esg/shared/db';
import { baseRow, type ExampleRow, type GenContext } from './context.js';

export async function makeRefuse(ctx: GenContext, n: number) {
  const rows: ExampleRow[] = [];
  for (const q of OFF_TOPIC_QUESTIONS.slice(0, n)) {
    ctx.progress.tried();
    const hits = await search(ctx.scope, q);
    for (const shown of [hits, []])
      rows.push({
        ...baseRow(ctx, 'refuse', q),
        answer: '',
        contextIds: shown.map((h) => h.passage.id),
        prompt: buildMessages(q, shown.map(toPromptPassage)),
        target: buildTarget({ kind: 'refuse', answer: '' }),
      });
    ctx.progress.kept();
    await ctx.progress.save();
  }
  return rows;
}
