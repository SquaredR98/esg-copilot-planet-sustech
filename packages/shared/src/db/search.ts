/**
 * Source-library search. The tenant + access-group filter is applied HERE, in
 * SQL, on every query — there is no unfiltered search function for a caller to
 * accidentally use.
 */
import { and, cosineDistance, eq, inArray, or, sql } from 'drizzle-orm';
import { env } from '../env.js';
import { embed } from '../ollama.js';
import type { PromptPassage } from '../prompts.js';
import { db } from './index.js';
import { passage, sourceFile } from './schema.js';

/** Who is searching: only these two fields decide what they may see. */
export interface SearchScope {
  customerId: string;
  accessGroups: string[];
}

export function visiblePassages(p: SearchScope) {
  return and(
    or(
      eq(passage.customerId, p.customerId),
      eq(passage.customerId, env().SHARED_CUSTOMER_ID),
    ),
    inArray(passage.accessGroup, [...p.accessGroups, 'public']),
  );
}

export type Hit = Awaited<ReturnType<typeof search>>[number];

export async function search(p: SearchScope, query: string, k = 6) {
  const [qv] = await embed([query], 'query');
  const dist = cosineDistance(passage.embedding, qv!);
  // TODO: hybrid search — add Postgres full-text (ts_rank) and merge with
  // reciprocal rank fusion; exact codes like "BRSR Principle 6" match better on
  // keywords than on embeddings.
  return db()
    .select({ passage, file: sourceFile, score: sql<number>`1 - (${dist})` })
    .from(passage)
    .innerJoin(sourceFile, eq(sourceFile.id, passage.fileId))
    .where(and(visiblePassages(p), eq(sourceFile.deleted, false)))
    .orderBy(dist)
    .limit(k);
}

/** A hit as the prompt shows it (used by chat AND by training examples). */
export function toPromptPassage(h: Hit): PromptPassage {
  return {
    file: h.file.fileName,
    page: h.passage.pageStart,
    sheet: h.passage.sheet,
    rows: h.passage.rows,
    text: h.passage.text,
  };
}
