/**
 * What: the passages questions may be written from, own files first.
 * Called by: generate-examples.ts.
 *
 * Rules:
 *   - only 'all_staff' / 'public' passages: anything trained into the model
 *     can be pulled out by ANY user, so restricted files (e.g. 'finance')
 *     stay search-only
 *   - at least 200 characters (shorter ones rarely hold a whole fact)
 *   - the version's own files first, then the shared library if asked;
 *     each group shuffled, so a re-run picks other passages
 * Example (real, org01 v3): own = 1 passage (the 273-char energy note),
 *   then library passages from the 4 BRSR / GRI PDFs.
 */
import { and, eq, inArray, sql } from 'drizzle-orm';
import { env } from '@esg/shared';
import { db, passage, sourceFile } from '@esg/shared/db';

export const TRAINABLE_GROUPS = ['all_staff', 'public'];
const MIN_PASSAGE_CHARS = 200;

export type PoolPassage = {
  id: string;
  text: string;
  fileId: string;
  page: number | null;
};

const cols = {
  id: passage.id,
  text: passage.text,
  fileId: passage.fileId,
  page: passage.pageStart,
};

export async function passagePool(
  fileIds: string[],
  customerId: string,
  includeLibrary: boolean,
): Promise<PoolPassage[]> {
  const own = fileIds.length
    ? await select(
        and(
          inArray(passage.fileId, fileIds),
          eq(passage.customerId, customerId),
        ),
      )
    : [];
  const library = includeLibrary
    ? await select(eq(passage.customerId, env().SHARED_CUSTOMER_ID))
    : [];
  return [...shuffle(own), ...shuffle(library)];
}

function select(where: ReturnType<typeof and>) {
  return db()
    .select(cols)
    .from(passage)
    .innerJoin(sourceFile, eq(sourceFile.id, passage.fileId))
    .where(
      and(
        where,
        inArray(passage.accessGroup, TRAINABLE_GROUPS),
        sql`length(${passage.text}) >= ${MIN_PASSAGE_CHARS}`,
        eq(sourceFile.deleted, false),
      ),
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
