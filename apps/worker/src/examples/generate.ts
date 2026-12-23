/**
 * Generate training examples for one dataset version.
 *
 * Each example is what the model will see in chat (rules + 6 retrieved
 * sources + question) and the exact JSON reply it should give. Mix:
 *   ~70% qa        a teacher model writes a question from one passage; the
 *                  quote must pass the same check chat uses
 *   ~20% not_found a real question, but the sources that answer it removed
 *   ~10% refuse    off-topic questions
 * Only "all staff" passages are used: anything trained into the model can be
 * pulled out by ANY user, so restricted files stay search-only.
 */
import { and, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  buildMessages,
  buildTarget,
  chat,
  env,
  needsThePassage,
  normaliseQuestion,
  OFF_TOPIC_QUESTIONS,
  quoteInPassage,
  splitFor,
  type ExampleKind,
} from '@esg/shared';
import {
  datasetVersion,
  db,
  passage,
  search,
  sourceFile,
  toPromptPassage,
  trainingExample,
  type Generation,
  type Hit,
} from '@esg/shared/db';

export type GenerateJob = {
  datasetVersionId: string;
  count: number;
  includeLibrary: boolean;
};

// What the teacher must return (forced by Ollama, like chat's reply).
const QA_SCHEMA = {
  type: 'object',
  required: ['question', 'answer', 'quote'],
  properties: {
    question: { type: 'string' },
    answer: { type: 'string' },
    quote: { type: 'string' },
  },
};
const QA = z.object({
  question: z.string(),
  answer: z.string(),
  quote: z.string(),
});

const TEACHER_RULES = [
  'You write training data for an ESG reporting assistant.',
  'Read the passage and return JSON with three fields:',
  '- question: one question the passage answers. It must make sense on its',
  '  own: name the subject (company, standard, principle or indicator).',
  '  Never mention "the passage" or "this document".',
  '- answer: the ANSWER to that question as a statement of fact, 1-2',
  '  sentences, using only facts from the passage. Never repeat the question.',
  '- quote: 12-200 characters copied EXACTLY from the passage that prove the',
  '  answer.',
  'Never include personal data or text like [EMAIL] or [PHONE].',
  'If the passage has no usable fact (only headings, a contents list or a',
  'blank form), return an empty question.',
  '',
  'Example passage: "Scope 1 emissions are direct emissions from sources',
  'owned or controlled by the entity, such as fuel burnt in boilers."',
  'Example output: {"question": "What are Scope 1 emissions under BRSR?",',
  '"answer": "Scope 1 emissions are direct emissions from sources the entity',
  'owns or controls, such as fuel burnt in boilers.", "quote": "direct',
  'emissions from sources owned or controlled by the entity"}',
].join('\n');

// Only these groups may go into the weights (see top of file).
const TRAINABLE_GROUPS = ['all_staff', 'public'];
const MIN_PASSAGE_CHARS = 200;

type Pool = { id: string; text: string; fileId: string; page: number | null };
type Row = typeof trainingExample.$inferInsert;

export async function generateExamples(job: GenerateJob) {
  const [v] = await db()
    .select()
    .from(datasetVersion)
    .where(eq(datasetVersion.id, job.datasetVersionId));
  if (!v) throw new Error(`version ${job.datasetVersionId} not found`);
  const scope = { customerId: v.customerId, accessGroups: TRAINABLE_GROUPS };

  const nQa = Math.round(job.count * 0.7);
  const nNotFound = Math.round(job.count * 0.2);
  const nRefuse = job.count - nQa - nNotFound;

  const g: Generation = {
    state: 'running',
    total: job.count,
    done: 0,
    kept: 0,
    dropped: {},
    startedAt: new Date().toISOString(),
  };
  const save = () =>
    db()
      .update(datasetVersion)
      .set({ generation: { ...g } })
      .where(eq(datasetVersion.id, v.id));
  const drop = (reason: string) => {
    g.dropped[reason] = (g.dropped[reason] ?? 0) + 1;
  };
  await save();

  // Start again: replace earlier generated examples nobody approved or edited.
  await db()
    .delete(trainingExample)
    .where(
      and(
        eq(trainingExample.datasetVersionId, v.id),
        eq(trainingExample.origin, 'generated'),
        sql`${trainingExample.status} <> 'approved'`,
      ),
    );

  const pool = await passagePool(v.fileIds, scope.customerId, job);
  const rows: Row[] = [];
  const seen = new Set<string>();
  const base = (kind: ExampleKind, question: string) => ({
    datasetVersionId: v.id,
    customerId: v.customerId,
    kind,
    question,
    origin: 'generated' as const,
    split: splitFor(question),
  });

  // --- qa: one passage -> one question ---
  const qaPool = pool.slice(0, Math.min(pool.length, nQa * 2)); // spares
  const qaQuestions: { q: string; p: Pool; quote: string }[] = [];
  for (const p of qaPool) {
    if (qaQuestions.length >= nQa) break;
    g.done++;
    const qa = await askTeacher(p.text);
    if (!qa || !qa.question.trim()) drop('no usable fact');
    else if (!isQuestion(qa.question)) drop('question incomplete');
    else if (needsThePassage(qa.question)) drop('question needs the passage');
    else if (/\[(EMAIL|PHONE)\]/i.test(qa.question + qa.answer))
      drop('personal data');
    else if (!isStatement(qa.question, qa.answer))
      drop('answer repeats the question');
    else if (!quoteInPassage(qa.quote, p.text)) drop('quote not in passage');
    else if (seen.has(normaliseQuestion(qa.question))) drop('duplicate');
    else {
      seen.add(normaliseQuestion(qa.question));
      const hits = await withGold(await search(scope, qa.question), p.id);
      const sourceNo = hits.findIndex((h) => h.passage.id === p.id) + 1;
      rows.push({
        ...base('qa', qa.question),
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
      });
      qaQuestions.push({ q: qa.question, p, quote: qa.quote });
      g.kept++;
    }
    await save();
  }

  // --- not_found: same questions, the answering file taken away ---
  for (const { q, p, quote } of qaQuestions.slice(0, nNotFound)) {
    g.done++;
    const hits = (await search(scope, q, 12))
      .filter((h) => h.passage.fileId !== p.fileId)
      .slice(0, 6);
    // Another file may say the same thing (e.g. GRI repeats BRSR): skip.
    if (hits.some((h) => quoteInPassage(quote, h.passage.text)))
      drop('answer also in another file');
    else {
      const question = q;
      rows.push({
        ...base('not_found', question),
        // Different split key from its qa twin so the pair isn't separated
        split: splitFor(`${question} #not_found`),
        answer: '',
        contextIds: hits.map((h) => h.passage.id),
        prompt: buildMessages(question, hits.map(toPromptPassage)),
        target: buildTarget({ kind: 'not_found', answer: '' }),
      });
      g.kept++;
    }
    await save();
  }

  // --- refuse: off-topic questions ---
  for (const q of OFF_TOPIC_QUESTIONS.slice(0, nRefuse)) {
    g.done++;
    const hits = await search(scope, q); // whatever search finds: realistic
    rows.push({
      ...base('refuse', q),
      answer: '',
      contextIds: hits.map((h) => h.passage.id),
      prompt: buildMessages(q, hits.map(toPromptPassage)),
      target: buildTarget({ kind: 'refuse', answer: '' }),
    });
    g.kept++;
    await save();
  }

  if (rows.length) await db().insert(trainingExample).values(rows);
  const [{ n }] = (await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(trainingExample)
    .where(eq(trainingExample.datasetVersionId, v.id))) as [{ n: number }];
  await db()
    .update(datasetVersion)
    .set({ exampleCount: n })
    .where(eq(datasetVersion.id, v.id));

  g.state = 'done';
  g.finishedAt = new Date().toISOString();
  await save();
  return { kept: g.kept, dropped: g.dropped };
}

/** Passages that may be trained on, long enough to hold a fact, shuffled. */
async function passagePool(
  fileIds: string[],
  customerId: string,
  job: GenerateJob,
): Promise<Pool[]> {
  const cols = {
    id: passage.id,
    text: passage.text,
    fileId: passage.fileId,
    page: passage.pageStart,
  };
  const trainable = and(
    inArray(passage.accessGroup, TRAINABLE_GROUPS),
    sql`length(${passage.text}) >= ${MIN_PASSAGE_CHARS}`,
    eq(sourceFile.deleted, false),
  );
  const own = fileIds.length
    ? await db()
        .select(cols)
        .from(passage)
        .innerJoin(sourceFile, eq(sourceFile.id, passage.fileId))
        .where(
          and(
            trainable,
            inArray(passage.fileId, fileIds),
            eq(passage.customerId, customerId),
          ),
        )
    : [];
  const library = job.includeLibrary
    ? await db()
        .select(cols)
        .from(passage)
        .innerJoin(sourceFile, eq(sourceFile.id, passage.fileId))
        .where(and(trainable, eq(passage.customerId, env().SHARED_CUSTOMER_ID)))
    : [];
  // Own documents first (they matter most), each group in random order.
  return [...shuffle(own), ...shuffle(library)];
}

async function askTeacher(text: string) {
  try {
    const raw = await chat(
      [
        { role: 'system', content: TEACHER_RULES },
        { role: 'user', content: `<passage>\n${text}\n</passage>` },
      ],
      env().GEN_MODEL,
      { schema: QA_SCHEMA, maxTokens: 400 },
    );
    const parsed = QA.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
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

/** A whole question: long enough and ending with "?". */
export function isQuestion(q: string): boolean {
  return q.trim().length >= 15 && q.trim().endsWith('?');
}

/** The answer must answer: not a question, not the question repeated. */
export function isStatement(question: string, answer: string): boolean {
  const a = normaliseQuestion(answer);
  return (
    a.length > 0 &&
    !answer.trim().endsWith('?') &&
    !a.includes(normaliseQuestion(question)) &&
    !/\bwould ask\b/i.test(answer)
  );
}

function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j]!, b[i]!];
  }
  return b;
}
