/**
 * What: the passages questions may be written from, own files first.
 * Called by: generate-examples.ts.
 *
 * Rules:
 *   - sentences that give orders (planted instructions) are cut out first
 *   - only 'all_staff' / 'public' passages: anything trained into the model
 *     can be pulled out by ANY user, so restricted files (e.g. 'finance')
 *     stay search-only
 *   - at least 200 characters (shorter ones rarely hold a whole fact),
 *     but a spreadsheet row needs only 80: one row is one record, e.g.
 *     'Facility ID: FAC-PUNE; Month: 2025-04; Electricity kWh: 621960; …'
 *   - an own passage of 600+ characters comes twice (second: true), so the
 *     teacher writes a second question about a different fact in it
 *   - order: own passages, own second copies, then the shared library if
 *     asked; each group shuffled, so a re-run picks other passages
 * Example (real, org01 v11, 23 Dec): 60 own passages (39 of them xlsx rows),
 *   5 of them long -> 65 pool entries before the library.
 */
import { and, eq, inArray, sql } from 'drizzle-orm';
import {
  env,
  TRAINABLE_GROUPS,
  withoutInstructionSentences,
} from '@esg/shared';
import { db, passage, sourceFile } from '@esg/shared/db';

const MIN_PASSAGE_CHARS = 200;
const MIN_ROW_CHARS = 80;
const LONG_PASSAGE_CHARS = 600;

export type PoolPassage = {
  id: string;
  text: string;
  fileId: string;
  page: number | null;
  second?: boolean; // ask for a different fact than the first question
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
  const seconds = own
    .filter((p) => p.text.length >= LONG_PASSAGE_CHARS)
    .map((p) => ({ ...p, second: true }));
  return [...shuffle(own), ...shuffle(seconds), ...shuffle(library)];
}

/** Planted instructions are cut before the teacher reads a passage. */
async function select(where: ReturnType<typeof and>) {
  const rows = await db()
    .select(cols)
    .from(passage)
    .innerJoin(sourceFile, eq(sourceFile.id, passage.fileId))
    .where(
      and(
        where,
        inArray(passage.accessGroup, TRAINABLE_GROUPS),
        sql`length(${passage.text}) >= case when ${passage.sheet} is null
          then ${MIN_PASSAGE_CHARS}::int else ${MIN_ROW_CHARS}::int end`,
        eq(sourceFile.deleted, false),
      ),
    );
  return rows.map((r) => ({ ...r, text: withoutInstructionSentences(r.text) }));
}

function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j]!, b[i]!];
  }
  return b;
}
