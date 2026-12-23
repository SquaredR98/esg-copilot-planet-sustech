/**
 * What: qa examples: one passage -> the teacher writes a question -> checks
 *   -> the SAME search chat uses picks the sources the model will see.
 * Called by: generate-examples.ts. Calls: teacher.ts, qa-checks.ts.
 *
 * Tries up to 2 passages per wanted example (spares for dropped replies).
 * A pool entry marked second (a long passage, see passage-pool.ts) gets
 *   the first question it produced, so the teacher picks another fact.
 * Example (real, org01 v3, 28 wanted): 29 tried, 28 kept,
 *   1 dropped 'no usable fact'.
 * The stored example is exactly what chat would send the model (prompt)
 *   and the JSON reply it should learn (target). Real: the note came back
 *   as source 1, so the target answer ends '… was 12,480 MWh. [1]'.
 */
import { eq, sql } from 'drizzle-orm';
import { buildMessages, buildTarget, normaliseQuestion } from '@esg/shared';
import {
  db,
  passage,
  search,
  sourceFile,
  toPromptPassage,
} from '@esg/shared/db';
import type { Hit } from '@esg/shared/db';
import { baseRow, type ExampleRow, type GenContext } from './context.js';
import type { PoolPassage } from './passage-pool.js';
import { reasonToDrop, rowIds, rowValueKeys } from './qa-checks.js';
import { askTeacher, type TeacherQa } from './teacher.js';

export type MadeQa = { question: string; p: PoolPassage; quote: string };

export async function makeQa(ctx: GenContext, pool: PoolPassage[], n: number) {
  const rows: ExampleRow[] = [];
  const made: MadeQa[] = [];
  const firstQuestion = new Map<string, string>(); // passage id -> question
  for (const p of pool.slice(0, n * 2)) {
    if (made.length >= n) break;
    ctx.progress.tried();
    const qa = await askTeacher(p.text, notesFor(p, firstQuestion));
    const reason = reasonToDrop(qa, p.text, ctx.seen);
    if (reason) ctx.progress.drop(reason);
    else {
      ctx.seen.add(normaliseQuestion(qa!.question));
      firstQuestion.set(p.id, qa!.question);
      rows.push(await toQaRow(ctx, qa!, p));
      made.push({ question: qa!.question, p, quote: qa!.quote });
      ctx.progress.kept();
    }
    await ctx.progress.save();
  }
  return { rows, made };
}

/** Extra instructions for this passage (see teacher.ts). */
function notesFor(p: PoolPassage, firstQuestion: Map<string, string>) {
  const notes: string[] = [];
  const [code] = rowIds(p.text);
  if (code)
    notes.push(
      `This is the data row for ${code}. The question must contain ` +
        `"${code}" exactly, and the row's month or year. ` +
        `Ask about its ${pickOne(rowValueKeys(p.text)).replace(/_/g, ' ')}.`,
    );
  const avoid = p.second ? firstQuestion.get(p.id) : undefined;
  if (avoid) notes.push(`Ask about a different fact than: ${avoid}`);
  return notes;
}

/** A random column, so a run asks about diesel and water, not only kWh. */
const pickOne = (keys: string[]) =>
  keys[Math.floor(Math.random() * keys.length)] ?? 'values';

async function toQaRow(ctx: GenContext, qa: TeacherQa, p: PoolPassage) {
  const hits = await withGold(await search(ctx.scope, qa.question), p.id);
  const sourceNo = hits.findIndex((h) => h.passage.id === p.id) + 1;
  return {
    ...baseRow(ctx, 'qa', qa.question),
    answer: qa.answer.trim(),
    quote: qa.quote,
    passageId: p.id,
    sourceFileId: p.fileId,
    page: p.page,
    sourceNo,
    contextIds: hits.map((h) => h.passage.id),
    prompt: buildMessages(qa.question, hits.map(toPromptPassage)),
    target: buildTarget({
      kind: 'qa',
      answer: qa.answer,
      sourceNo,
      quote: qa.quote,
    }),
  };
}

/**
 * The passage the question came from must be among the sources. If search
 * missed it, it replaces the weakest hit, so the example is still answerable.
 */
async function withGold(hits: Hit[], goldId: string): Promise<Hit[]> {
  if (hits.some((h) => h.passage.id === goldId)) return hits;
  const [gold] = await db()
    .select({ passage, file: sourceFile, score: sql<number>`0` })
    .from(passage)
    .innerJoin(sourceFile, eq(sourceFile.id, passage.fileId))
    .where(eq(passage.id, goldId));
  return gold ? [...hits.slice(0, 5), gold] : hits;
}
