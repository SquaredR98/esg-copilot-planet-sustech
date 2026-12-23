/**
 * What: rules for datasets: list, create, and the detail the Data page shows.
 * Called by: datasets.controller.ts.
 * Calls: datasets.repository.ts, files.repository.ts, latestVersion (shared).
 *
 * Example:
 *   getDatasetDetail('ds_61d74b93d4af', 'org01') ->
 *     { dataset: { id, name: 'Main' },
 *       current: { version: 3, status: 'ready', fileIds: ['f_908e…'], … },
 *       versions: [v3, v2, v1 (deleted)],
 *       files: [{ fileName: 'org01-energy-note.md', status: 'ready', … }] }
 *   getDatasetDetail('ds_61d74b93d4af', 'org02') -> HttpError 404
 *     (404, not 403: another organisation can't even learn it exists)
 */
import { latestVersion } from '@esg/shared/db';
import { HttpError } from '../../common/http-error.js';
import * as datasets from './datasets.repository.js';
import { listFilesByIds } from './files.repository.js';

export const listDatasets = datasets.listDatasets;

export async function createDataset(customerId: string, name: string) {
  const row = await datasets.insertDataset(customerId, name);
  return { id: row.id };
}

/** The dataset, or 404 if it isn't this customer's. */
export async function requireDataset(id: string, customerId: string) {
  const row = await datasets.findDataset(id, customerId);
  if (!row) throw new HttpError(404, 'dataset not found');
  return row;
}

export async function getDatasetDetail(id: string, customerId: string) {
  const dataset = await requireDataset(id, customerId);
  const versions = await datasets.listVersions(id);
  const current = await latestVersion(id);
  const files = await listFilesByIds(current?.fileIds ?? [], customerId);
  return { dataset, current: current ?? null, versions, files };
}

/**
 * A dataset version of this customer, or 404. Exported from the module:
 * examples and training work on a version.
 *   requireVersion('dsv_dd2bf7f8d093', 'org01') -> v3
 *   requireVersion('dsv_dd2bf7f8d093', 'org02') -> HttpError 404
 */
export async function requireVersion(id: string, customerId: string) {
  const row = await datasets.findVersion(id, customerId);
  if (!row) throw new HttpError(404, 'version not found');
  return row;
}
