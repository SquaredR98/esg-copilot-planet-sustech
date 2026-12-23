/**
 * What: approves every example still waiting for review.
 * Used by: ApproveAllButton.
 * Calls: examples.api.ts (approveAll).
 *
 * Example (org01 v3): mutate() -> toast "39 approved".
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { approveAll } from '../examples.api';

export function useApproveAll(versionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => approveAll(versionId),
    onSuccess: (r) => toast.success(`${r.approved} approved`),
    onError: (e) => toast.error((e as Error).message),
    onSettled: () => qc.invalidateQueries({ queryKey: ['examples'] }),
  });
}
