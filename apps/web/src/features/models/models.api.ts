/**
 * What: the calls the Models page makes to the API.
 * Used by: features/models/hooks/*.
 * Calls: lib/api.ts.
 *
 * Examples (real, org01):
 *   fetchModels()         -> [{ id: 'base', status: 'published',
 *                               shared: true, … }]
 *   publishModel('base')  -> 404 (the shared base is not this org's)
 *   publishModel(<worse>)  -> 409: blocked by the quality gate
 */
import { api } from '@/lib/api';
import type { ModelRow } from './models.types';

export const fetchModels = () => api<ModelRow[]>('/api/models');

export const publishModel = (id: string) =>
  api(`/api/models/${id}/publish`, { method: 'POST', json: {} });
