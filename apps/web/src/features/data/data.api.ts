/**
 * What: every call the Data page makes to the API (one function each).
 * Used by: features/data/hooks/*.
 * Calls: lib/api.ts (adds the login token, throws the server's message).
 *
 * Examples (real replies, org01):
 *   fetchDatasets()          -> [{ id: 'ds_61d74b93d4af', name: 'Main' }]
 *   uploadFile('ds_61d7…', file, 'all_staff')
 *                            -> { duplicate: false, version: 3 }
 *   deleteFile('f_908e…')    -> { retiredVersions: [3], created: [4] }
 */
import { api } from '@/lib/api';
import type { DatasetDetail, LibraryFile } from './data.types';

export const fetchDatasets = () =>
  api<{ id: string; name: string }[]>('/api/datasets');

export const fetchDatasetDetail = (id: string) =>
  api<DatasetDetail>(`/api/datasets/${id}`);

export const createDataset = (name: string) =>
  api<{ id: string }>('/api/datasets', { method: 'POST', json: { name } });

export function uploadFile(datasetId: string, file: File, group: string) {
  const form = new FormData();
  form.append('accessGroup', group); // fields before the file (multer reads
  form.append('file', file); //         the form in order)
  return api<{ duplicate: boolean; version?: number }>(
    `/api/datasets/${datasetId}/files`,
    { method: 'POST', body: form },
  );
}

export const deleteFile = (id: string) =>
  api<{ retiredVersions: number[]; created: number[] }>(`/api/files/${id}`, {
    method: 'DELETE',
  });

export const fetchLibrary = () => api<LibraryFile[]>('/api/library');
