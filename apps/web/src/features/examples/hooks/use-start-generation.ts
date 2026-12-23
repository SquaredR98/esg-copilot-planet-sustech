/**
 * What: starts generating examples for a version (a background job).
 * Used by: GenerateCard.
 * Calls: examples.api.ts (startGeneration).
 *
 * Example: mutate({ count: 40, includeLibrary: true }) -> toast
 *   "Generating examples…"; the list then polls and shows progress.
 *   While files are still being read -> toast "wait until every file is
 *   read" (the API's 409).
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { startGeneration } from '../examples.api';

export function useStartGeneration(versionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { count: number; includeLibrary: boolean }) =>
      startGeneration(versionId, body),
    onSuccess: () => toast.success('Generating examples…'),
    onError: (e) => toast.error((e as Error).message),
    onSettled: () => qc.invalidateQueries({ queryKey: ['examples'] }),
  });
}
