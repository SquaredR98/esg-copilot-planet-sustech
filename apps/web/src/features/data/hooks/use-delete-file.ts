/**
 * What: deletes one file and says which versions were retired / created.
 * Used by: DeleteFileDialog.
 * Calls: data.api.ts (deleteFile).
 *
 * Example: delete org01-energy-note.md while on v3
 *   -> toast "Deleted. Retired v3; now on v4." and the page reloads its data
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { deleteFile } from '../data.api';

export function useDeleteFile(onDone: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteFile,
    onSuccess: (r) => {
      toast.success(
        `Deleted. Retired v${r.retiredVersions.join(', v')}; ` +
          `now on v${r.created.join(', v')}.`,
      );
      onDone();
    },
    onError: (e) => toast.error((e as Error).message),
    onSettled: () => qc.invalidateQueries({ queryKey: ['dataset'] }),
  });
}
