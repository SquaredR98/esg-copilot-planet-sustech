/**
 * What: the Cancel button on a queued or running job.
 * Used by: TrainingJobCard.
 * Calls: training.api.ts (cancelJob).
 *
 * The trainer sees the cancel within 2 s, stops and saves nothing.
 * Example: mutate('tj_…') -> toast "Training cancelled"; the job and the
 *   list reload. A job that just finished -> toast "not found or already
 *   finished" (the API's 404).
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { cancelJob } from '../training.api';

export function useCancelJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: cancelJob,
    onSuccess: () => toast.success('Training cancelled'),
    onError: (e) => toast.error((e as Error).message),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['training-jobs'] });
      qc.invalidateQueries({ queryKey: ['job'] });
    },
  });
}
