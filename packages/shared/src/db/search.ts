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

export type Hit = Awaited<ReturnType<typeof vectorSearch>>[number];

// How many candidates each method brings before they are merged.
const CANDIDATES = 20;
// Reciprocal rank fusion constant (the usual value from the RRF paper).
const RRF_K = 60;

/**
 * Hybrid search: meaning (embeddings) + exact words (Postgres full text),
 * merged by reciprocal rank fusion: score = sum of 1 / (60 + rank) over the
 * two lists. Embeddings miss exact codes ("Principle 6", "P5E3"); keywords
 * miss paraphrases; together they find both. Both queries carry the SAME
 * tenant + access filter. `score` stays the cosine similarity (the
 * relevance gate in chat uses it).
 */
export async function search(p: SearchScope, query: string, k = 6) {
  const [qv] = await embed([query], 'query');
  const [byMeaning, byWords] = await Promise.all([
    vectorSearch(p, qv!, CANDIDATES),
    keywordSearch(p, qv!, query, CANDIDATES),
  ]);
  const fused = new Map<string, { hit: Hit; rrf: number }>();
  for (const list of [byMeaning, byWords])
    list.forEach((hit, rank) => {
      const f = fused.get(hit.passage.id) ?? { hit, rrf: 0 };
      f.rrf += 1 / (RRF_K + rank + 1);
      fused.set(hit.passage.id, f);
    });
  return [...fused.values()]
    .sort((a, b) => b.rrf - a.rrf)
    .slice(0, k)
    .map((f) => f.hit);
}

function vectorSearch(p: SearchScope, qv: number[], k: number) {
  const dist = cosineDistance(passage.embedding, qv);
  return db()
    .select({ passage, file: sourceFile, score: sql<number>`1 - (${dist})` })
    .from(passage)
    .innerJoin(sourceFile, eq(sourceFile.id, passage.fileId))
    .where(and(visiblePassages(p), eq(sourceFile.deleted, false)))
    .orderBy(dist)
    .limit(k);
}

/** Words of the question joined with OR; Postgres drops stop words. */
export function toOrQuery(query: string): string {
  const words = query.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  return [...new Set(words)].join(' | ');
}

async function keywordSearch(
  p: SearchScope,
  qv: number[],
  query: string,
  k: number,
) {
  const or = toOrQuery(query);
  if (!or) return [];
  const tsq = sql`to_tsquery('english', ${or})`;
  const doc = sql`to_tsvector('english', ${passage.text})`;
  const dist = cosineDistance(passage.embedding, qv);
  return (
    db()
      .select({ passage, file: sourceFile, score: sql<number>`1 - (${dist})` })
      .from(passage)
      .innerJoin(sourceFile, eq(sourceFile.id, passage.fileId))
      .where(
        and(
          visiblePassages(p),
          eq(sourceFile.deleted, false),
          sql`${doc} @@ ${tsq}`,
        ),
      )
      // cover density: more question words, closer together = higher
      .orderBy(sql`ts_rank_cd(${doc}, ${tsq}) desc`)
      .limit(k)
  );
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
