/**
 * What: SQL for uploaded files (table source_file) and their passages.
 * Called by: upload.service.ts, delete-file.service.ts, files.service.ts,
 *   datasets.service.ts.
 * Calls: Drizzle.
 *
 * Example:
 *   findFileBySha('org01', 'c2edbcd4…') -> the earlier upload of the same
 *     bytes (even if deleted), or undefined
 *   listFilesByIds(['f_908e9356ce0d'], 'org01') -> [{ id, fileName:
 *     'org01-energy-note.md', status: 'ready', summary: { pages: 1, … } }]
 */
import { and, asc, desc, eq, inArray, or, sql } from 'drizzle-orm';
import { env } from '@esg/shared';
import { db, sourceFile } from '@esg/shared/db';

/** Columns safe to send to the browser: never storageUri (a disk path). */
export const PUBLIC_FILE_COLUMNS = {
  id: sourceFile.id,
  fileName: sourceFile.fileName,
  mimeType: sourceFile.mimeType,
  accessGroup: sourceFile.accessGroup,
  pageCount: sourceFile.pageCount,
  status: sourceFile.status,
  summary: sourceFile.summary,
  createdAt: sourceFile.createdAt,
};

export type NewFile = typeof sourceFile.$inferInsert;

export async function findFileBySha(customerId: string, sha256: string) {
  const [row] = await db()
    .select()
    .from(sourceFile)
    .where(
      and(eq(sourceFile.customerId, customerId), eq(sourceFile.sha256, sha256)),
    );
  return row;
}

export async function insertFile(values: NewFile) {
  const [row] = await db().insert(sourceFile).values(values).returning();
  return row!;
}

/** A deleted file uploaded again: the same row comes back to life. */
export async function reviveFile(id: string, values: NewFile) {
  const [row] = await db()
    .update(sourceFile)
    .set(values)
    .where(eq(sourceFile.id, id))
    .returning();
  return row!;
}

export function listFilesByIds(ids: string[], customerId: string) {
  if (ids.length === 0) return Promise.resolve([]);
  return db()
    .select(PUBLIC_FILE_COLUMNS)
    .from(sourceFile)
    .where(
      and(inArray(sourceFile.id, ids), eq(sourceFile.customerId, customerId)),
    )
    .orderBy(desc(sourceFile.createdAt));
}

/** The organisation's OWN live file (never the shared library). */
export async function findOwnFile(id: string, customerId: string) {
  const [row] = await db()
    .select()
    .from(sourceFile)
    .where(
      and(
        eq(sourceFile.id, id),
        eq(sourceFile.customerId, customerId),
        eq(sourceFile.deleted, false),
      ),
    );
  return row;
}

/** A file this caller may open: own or shared, and in one of their groups. */
export async function findViewableFile(
  id: string,
  customerId: string,
  accessGroups: string[],
) {
  const [row] = await db()
    .select()
    .from(sourceFile)
    .where(
      and(
        eq(sourceFile.id, id),
        eq(sourceFile.deleted, false),
        or(
          eq(sourceFile.customerId, customerId),
          eq(sourceFile.customerId, env().SHARED_CUSTOMER_ID),
        ),
        inArray(sourceFile.accessGroup, [...accessGroups, 'public']),
      ),
    );
  return row;
}

export function listLibraryFiles() {
  return db()
    .select({
      ...PUBLIC_FILE_COLUMNS,
      // Plain SQL with table names: inside sql`` Drizzle leaves columns
      // unqualified, and "id" would then mean passage.id.
      passages: sql<number>`(select count(*)::int from passage p
        where p.file_id = source_file.id)`,
    })
    .from(sourceFile)
    .where(
      and(
        eq(sourceFile.customerId, env().SHARED_CUSTOMER_ID),
        eq(sourceFile.deleted, false),
      ),
    )
    .orderBy(asc(sourceFile.fileName));
}
