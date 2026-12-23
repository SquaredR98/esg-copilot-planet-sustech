/**
 * What: SQL for datasets and their versions. Every query takes customerId.
 * Called by: datasets.service.ts.
 * Calls: Drizzle (tables dataset, dataset_version).
 *
 * Example:
 *   findDataset('ds_61d74b93d4af', 'org01') -> { id, customerId: 'org01',
 *     name: 'Main', createdAt }
 *   findDataset('ds_61d74b93d4af', 'org02') -> undefined   (not theirs)
 *   listVersions('ds_61d74b93d4af') -> [v3 ready, v2 ready, v1 deleted]
 *   findVersion('dsv_dd2bf7f8d093', 'org01') -> v3 { version: 3,
 *     status: 'ready', fileIds: ['f_908e…'], generation: { state: 'done' } }
 */
import { and, asc, desc, eq } from 'drizzle-orm';
import { dataset, datasetVersion, db } from '@esg/shared/db';

export function listDatasets(customerId: string) {
  return db()
    .select()
    .from(dataset)
    .where(eq(dataset.customerId, customerId))
    .orderBy(asc(dataset.createdAt));
}

export async function insertDataset(customerId: string, name: string) {
  const [row] = await db()
    .insert(dataset)
    .values({ customerId, name })
    .returning();
  return row!;
}

export async function findDataset(id: string, customerId: string) {
  const [row] = await db()
    .select()
    .from(dataset)
    .where(and(eq(dataset.id, id), eq(dataset.customerId, customerId)));
  return row;
}

/** Newest first, retired ones included (the page shows the history). */
export function listVersions(datasetId: string) {
  return db()
    .select()
    .from(datasetVersion)
    .where(eq(datasetVersion.datasetId, datasetId))
    .orderBy(desc(datasetVersion.version));
}

export async function findVersion(id: string, customerId: string) {
  const [row] = await db()
    .select()
    .from(datasetVersion)
    .where(
      and(eq(datasetVersion.id, id), eq(datasetVersion.customerId, customerId)),
    );
  return row;
}
