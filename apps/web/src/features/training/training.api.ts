/**
 * What: the calls the Training page makes to the API.
 * Used by: features/training/hooks/*.
 * Calls: lib/api.ts.
 *
 * Examples (real, org01):
 *   fetchEstimate('dsv_0f53f56fbebe', 'quick') -> { trainable: 71, … }
 *   fetchJobs()        -> [] before the first run; newest first after
 *   fetchJob('tj_none') -> 404 'not found' (also for another org's job)
 *   startTraining(…, key) -> { jobId, status: 'queued', estimate }
 *     the same key twice -> the same job (a double click starts one run)
 *   cancelJob(id)      -> { status: 'cancelled' }; a finished job -> 404
 */
import { api } from '@/lib/api';
import type { Estimate, Job, JobSummary, Preset } from './training.types';

export const fetchEstimate = (versionId: string, preset: Preset) =>
  api<Estimate>(
    `/api/training-estimate?datasetVersionId=${versionId}&preset=${preset}`,
  );

export const fetchJobs = () => api<JobSummary[]>('/api/training-jobs');

export const fetchJob = (id: string) => api<Job>(`/api/training-jobs/${id}`);

export const startTraining = (
  body: { datasetVersionId: string; preset: Preset },
  idempotencyKey: string,
) =>
  api<{ jobId: string; status: string }>('/api/training-jobs', {
    method: 'POST',
    json: body,
    headers: { 'Idempotency-Key': idempotencyKey },
  });

export const cancelJob = (id: string) =>
  api(`/api/training-jobs/${id}/cancel`, { method: 'POST', json: {} });
