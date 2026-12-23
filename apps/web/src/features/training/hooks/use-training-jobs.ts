/**
 * What: the organisation's training jobs, newest first. Re-asks every 3 s
 *   while the newest one is queued or running (status and model update).
 * Used by: TrainingPage (latest job), JobHistoryCard, StartTrainingCard.
 * Calls: training.api.ts (fetchJobs).
 *
 * Example: [] before the first run; then [{ id: 'tj_…', status: 'running',
 *   preset: 'quick', version: 11, model: null, … }]
 */
import { useQuery } from '@tanstack/react-query';
import { fetchJobs } from '../training.api';
import { isActive } from '../training.labels';

export const useTrainingJobs = () =>
  useQuery({
    queryKey: ['training-jobs'],
    queryFn: fetchJobs,
    refetchInterval: (q) =>
      isActive(q.state.data?.[0]?.status) ? 3000 : false,
  });
