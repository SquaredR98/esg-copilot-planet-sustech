/**
 * What: the Run tests button: starts the whole test set on one model.
 * Used by: ModelsCard.
 * Calls: models.api.ts (startTestRun).
 *
 * Example: mutate('org01-esg-v3') -> toast "Testing org01-esg-v3 (about
 *   5 minutes)"; another run going -> toast with the API's 409 message.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { startTestRun } from '../models.api';

export function useStartTestRun() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: startTestRun,
    onSuccess: (r) => toast.success(`Testing ${r.started} (about 5 minutes)`),
    onError: (e) => toast.error((e as Error).message),
    onSettled: () => qc.invalidateQueries({ queryKey: ['test-runs'] }),
  });
}
