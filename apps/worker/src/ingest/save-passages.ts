/**
 * What: saves a file's passages and marks the file 'ready', in one
 *   transaction. Returns false (and saves nothing) when the file was deleted
 *   while it was being read.
 * Called by: ingest-file.ts.
 *
 * Why the row lock: reading + embedding a big PDF takes minutes. The API's
 *   delete locks the same file row first, so either the delete waits for
 *   this save, or this save sees deleted = true and stops. Without it a
 *   deleted file could come back as searchable passages.
 * Idempotent: old passages of the file are deleted first, so a retried
 *   job replaces them instead of adding a second copy.
 */
import { eq } from 'drizzle-orm';
import type { FileSummary } from '@esg/shared/db';
import { db, passage, sourceFile } from '@esg/shared/db';
import type { PassageRow } from './make-passages.js';

export function savePassages(
  fileId: string,
  rows: PassageRow[],
  summary: FileSummary & { pages: number },
) {
  return db().transaction(async (tx) => {
    const [now] = await tx
      .select({ deleted: sourceFile.deleted })
      .from(sourceFile)
      .where(eq(sourceFile.id, fileId))
      .for('update');
    if (!now || now.deleted) return false;
    await tx.delete(passage).where(eq(passage.fileId, fileId));
    if (rows.length) await tx.insert(passage).values(rows);
    await tx
      .update(sourceFile)
      .set({ pageCount: summary.pages, status: 'ready', summary })
      .where(eq(sourceFile.id, fileId));
    return true;
  });
}
