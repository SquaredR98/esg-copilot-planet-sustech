/**
 * What: the Publish button's action. On success it shows "Published" and
 *   reloads the list; on failure it shows why (see describePublishError).
 * Used by: ModelsCard.
 * Calls: models.api.ts (publishModel).
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { publishModel } from '../models.api';
import { describePublishError } from '../models.labels';

export function usePublishModel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: publishModel,
    onSuccess: () => {
      toast.success('Published');
      qc.invalidateQueries({ queryKey: ['models'] });
    },
    onError: (e) => toast.error(describePublishError(e as Error)),
  });
}
