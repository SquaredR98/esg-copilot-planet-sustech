/**
 * What: the calls the Models page makes to the API.
 * Used by: features/models/hooks/*.
 * Calls: lib/api.ts.
 *
 * Examples (real, org01):
 *   fetchModels()         -> [{ id: 'base', status: 'published',
 *                               shared: true, … }]
 *   publishModel({ id: 'base' })  -> 404 (the shared base is not this org's)
 *   publishModel({ id: <worse> })  -> 409: blocked by the quality gate;
 *     again with { overrideReason: '…' } -> published, reason logged
 *   fetchTestRuns('org01-esg-v3') -> { running: null, runs: [{ scores, … }] }
 *   startTestRun('org01-esg-v3')  -> { started: 'org01-esg-v3' } (~5 min)
 */
import { api } from '@/lib/api';
import type { ModelRow, TestRuns } from './models.types';

export const fetchModels = () => api<ModelRow[]>('/api/models');

export const publishModel = (p: { id: string; overrideReason?: string }) =>
  api(`/api/models/${p.id}/publish`, {
    method: 'POST',
    json: p.overrideReason ? { overrideReason: p.overrideReason } : {},
  });

export const fetchTestRuns = (id: string) =>
  api<TestRuns>(`/api/models/${id}/test-runs`);

export const startTestRun = (id: string) =>
  api<{ started: string }>(`/api/models/${id}/test-runs`, {
    method: 'POST',
    json: {},
  });
