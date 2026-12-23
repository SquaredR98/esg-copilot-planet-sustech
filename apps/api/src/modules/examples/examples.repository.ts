/**
 * What: SQL for training examples (table training_example). Every query is
 *   limited to one version or one customer.
 * Called by: generate.service.ts, review.service.ts, edit-example.service.ts.
 * Calls: Drizzle.
 *
 * Example (org01, version v3 = dsv_dd2bf7f8d093, 40 examples):
 *   listExamplePage('dsv_dd2b…', { kind: 'qa', page: 0 }) -> 20 rows like
 *     { id: 'ex_b65cdd60087f', question: 'What was the total electricity
 *       consumed across both plants…', kind: 'qa', status: 'approved',
 *       split: 'train', sourceNo: 1, fileName: 'org01-energy-note.md' }
 *   countGroups('dsv_dd2b…') -> [{ kind: 'qa', status: 'kept',
 *     split: 'train', n: 26 }, … 7 groups]
 */
import { and, count, desc, eq, inArray, type SQL, sql } from 'drizzle-orm';
import {
  datasetVersion,
  db,
  type Generation,
  passage,
  sourceFile,
  trainingExample,
} from '@esg/shared/db';
import type { ListQuery } from './examples.schemas.js';

export const PAGE_SIZE = 20;
const ex = trainingExample;

function filterOf(versionId: string, q: Omit<ListQuery, 'page'>) {
  return and(
    eq(ex.datasetVersionId, versionId),
    q.status ? eq(ex.status, q.status) : undefined,
    q.kind ? eq(ex.kind, q.kind) : undefined,
  ) as SQL;
}

/** The progress the page shows until the worker picks the job up. */
export async function markGenerationQueued(versionId: string, total: number) {
  const generation: Generation = {
    state: 'queued',
    total,
    done: 0,
    kept: 0,
    dropped: {},
  };
  await db()
    .update(datasetVersion)
    .set({ generation })
    .where(eq(datasetVersion.id, versionId));
}

export function listExamplePage(versionId: string, q: ListQuery) {
  return db()
    .select({
      id: ex.id,
      question: ex.question,
      answer: ex.answer,
      quote: ex.quote,
      page: ex.page,
      sourceNo: ex.sourceNo,
      kind: ex.kind,
      origin: ex.origin,
      status: ex.status,
      split: ex.split,
      fileName: sourceFile.fileName,
    })
    .from(ex)
    .leftJoin(sourceFile, eq(sourceFile.id, ex.sourceFileId))
    .where(filterOf(versionId, q))
    .orderBy(
      // Real questions first, then "not found", then off-topic refusals.
      sql`case ${ex.kind} when 'qa' then 0 when 'not_found' then 1 else 2 end`,
      desc(ex.createdAt),
    )
    .limit(PAGE_SIZE)
    .offset(q.page * PAGE_SIZE);
}

export async function countExamples(versionId: string, q: ListQuery) {
  const [row] = await db()
    .select({ n: count() })
    .from(ex)
    .where(filterOf(versionId, q));
  return row?.n ?? 0;
}

/** Counts per kind/status/split over the WHOLE version (for the cards). */
export function countGroups(versionId: string) {
  return db()
    .select({
      kind: ex.kind,
      status: ex.status,
      split: ex.split,
      n: sql<number>`count(*)::int`,
    })
    .from(ex)
    .where(eq(ex.datasetVersionId, versionId))
    .groupBy(ex.kind, ex.status, ex.split);
}

/** 'kept' (waiting for review) -> 'approved'. Returns how many. */
export async function approveAllKept(versionId: string) {
  const rows = await db()
    .update(ex)
    .set({ status: 'approved' })
    .where(and(eq(ex.datasetVersionId, versionId), eq(ex.status, 'kept')))
    .returning({ id: ex.id });
  return rows.length;
}

export async function findOwnExample(id: string, customerId: string) {
  const [row] = await db()
    .select()
    .from(ex)
    .where(and(eq(ex.id, id), eq(ex.customerId, customerId)));
  return row;
}

export type ExampleChanges = Partial<typeof ex.$inferInsert>;

export async function updateExample(id: string, changes: ExampleChanges) {
  await db().update(ex).set(changes).where(eq(ex.id, id));
}

/** The passages an example was built from, in the stored order. */
export async function findContextPassages(ids: string[]) {
  if (ids.length === 0) return [];
  const rows = await db()
    .select({ passage, file: sourceFile, score: sql<number>`0` })
    .from(passage)
    .innerJoin(sourceFile, eq(sourceFile.id, passage.fileId))
    .where(inArray(passage.id, ids));
  return ids
    .map((id) => rows.find((r) => r.passage.id === id))
    .filter((r) => r !== undefined);
}
