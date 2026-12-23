/**
 * What: uploads a Q&A pairs file and keeps the reply (added + why each
 *   other row was not added) for the card to show.
 * Used by: UploadPairsCard. Calls: examples.api.ts (uploadPairs).
 *
 * Example: mutate(pairs.jsonl) -> toast "Added 2, not added 2";
 *   data = { added: 2, rejected: [{ row: 3, reason: 'quote not found
 *   on that page' }, { row: 4, reason: 'number not in the passage' }] }
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { uploadPairs } from '../examples.api';

export function useUploadPairs(versionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => uploadPairs(versionId, file),
    onSuccess: (r) =>
      toast.success(`Added ${r.added}, not added ${r.rejected.length}`),
    onError: (e) => toast.error((e as Error).message),
    onSettled: () => qc.invalidateQueries({ queryKey: ['examples'] }),
  });
}
