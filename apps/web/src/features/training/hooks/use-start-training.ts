/**
 * What: the Start training button's action.
 * Used by: StartTrainingCard.
 * Calls: training.api.ts (startTraining).
 *
 * One Idempotency-Key per attempt, kept in a ref: a double click or a retry
 *   after a network error sends the same key, so the API returns the SAME
 *   job instead of starting two. After a success the next click gets a new
 *   key (a new run).
 * Example: mutate({ datasetVersionId: 'dsv_0f53f56fbebe', preset: 'quick' })
 *   -> toast "Training queued"; the jobs list reloads and starts polling.
 *   Another job still running -> toast with the API's 409 message.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { toast } from 'sonner';
import { startTraining } from '../training.api';
import type { Preset } from '../training.types';

export function useStartTraining() {
  const qc = useQueryClient();
  const key = useRef(crypto.randomUUID());
  return useMutation({
    mutationFn: (body: { datasetVersionId: string; preset: Preset }) =>
      startTraining(body, key.current),
    onSuccess: () => {
      key.current = crypto.randomUUID();
      toast.success('Training queued');
    },
    onError: (e) => toast.error((e as Error).message),
    onSettled: () => qc.invalidateQueries({ queryKey: ['training-jobs'] }),
  });
}
