/**
 * What: SQL for deleting a file: in ONE transaction, its passages go, the
 *   file is marked deleted and every version that used it is retired.
 * Called by: delete-file.service.ts.
 * Calls: Drizzle.
 *
 * Example:
 *   retireFile('f_908e9356ce0d', 'org01') -> [1]   (versions retired)
 *   afterwards: 0 passages for the file (chat can't find or cite it),
 *   source_file.deleted = true, dataset_version v1.status = 'deleted'
 *
 * Why one transaction: a half-done delete (passages gone, version still
 * "ready") would let training use data that no longer exists.
 */
import { and, eq, sql } from 'drizzle-orm';
import { datasetVersion, db, passage, sourceFile } from '@esg/shared/db';

/** Versions of this customer whose file list contains the file. */
export function holdsFile(fileId: string, customerId: string) {
  return and(
    eq(datasetVersion.customerId, customerId),
    sql`${datasetVersion.status} <> 'deleted'`,
    sql`${datasetVersion.fileIds} @> ${JSON.stringify([fileId])}::jsonb`,
  );
}

/** Datasets with a live version holding the file (before retiring). */
export function datasetsHoldingFile(fileId: string, customerId: string) {
  return db()
    .selectDistinct({ datasetId: datasetVersion.datasetId })
    .from(datasetVersion)
    .where(holdsFile(fileId, customerId));
}

export async function retireFile(fileId: string, customerId: string) {
  const retired = await db().transaction(async (tx) => {
    // File row FIRST: this locks it, so an ingest finishing right now
    // either saved before us (and we delete its passages next) or waits
    // and then sees deleted = true (apps/worker/src/ingest/ingest.ts).
    await tx
      .update(sourceFile)
      .set({ deleted: true })
      .where(eq(sourceFile.id, fileId));
    await tx.delete(passage).where(eq(passage.fileId, fileId));
    return tx
      .update(datasetVersion)
      .set({ status: 'deleted' })
      .where(holdsFile(fileId, customerId))
      .returning({ version: datasetVersion.version });
  });
  return retired.map((r) => r.version);
}
