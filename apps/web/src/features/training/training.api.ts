/**
 * What: the calls the Training page makes to the API.
 * Used by: features/training/hooks/*.
 * Calls: lib/api.ts.
 *
 * Example (real, org01): fetchJob('tj_none') -> 404 { error: 'not found' }
 *   (a job of another org also answers 404, never 403).
 */
import { api } from '@/lib/api';
import type { Job } from './training.types';

export const fetchJob = (id: string) => api<Job>(`/api/training-jobs/${id}`);
