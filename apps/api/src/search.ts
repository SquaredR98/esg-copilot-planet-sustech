/**
 * Source-library search. The tenant + access-group filter is applied HERE, in
 * SQL, on every query — there is no unfiltered search function for a caller to
 * accidentally use.
 */
import { and, cosineDistance, eq, inArray, or, sql } from 'drizzle-orm';
import { embed, env } from '@esg/shared';
import { db, passage, sourceFile } from '@esg/shared/db';
import type { Principal } from './auth.js';

export function visiblePassages(p: Principal) {
  return and(
    or(
      eq(passage.customerId, p.customerId),
      eq(passage.customerId, env().SHARED_CUSTOMER_ID),
    ),
    inArray(passage.accessGroup, [...p.accessGroups, 'public']),
  );
}

export type Hit = Awaited<ReturnType<typeof search>>[number];

export async function search(p: Principal, query: string, k = 6) {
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
