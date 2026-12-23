/**
 * What: loads one training job by id and re-asks every 3 s while it is
 *   queued or running, so the progress bar and loss chart move live.
 * Used by: TrainingJobCard.
 * Calls: training.api.ts (fetchJob).
 *
 * Example: useTrainingJob('')       -> does not ask (not a job id yet)
 *          useTrainingJob('tj_abc') -> asks now, then every 3 s until done
 */
import { useQuery } from '@tanstack/react-query';
import { fetchJob } from '../training.api';

const isActive = (status = '') => ['queued', 'running'].includes(status);

export const useTrainingJob = (jobId: string) =>
  useQuery({
    queryKey: ['job', jobId],
    queryFn: () => fetchJob(jobId),
    enabled: jobId.startsWith('tj_'),
    refetchInterval: (q) => (isActive(q.state.data?.status) ? 3000 : false),
  });
