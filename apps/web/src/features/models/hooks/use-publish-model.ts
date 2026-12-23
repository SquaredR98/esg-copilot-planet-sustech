/**
 * What: the Publish button's action. On success it shows "Published" and
 *   reloads the list. When the quality gate blocks it (409), it opens the
 *   override dialog instead of failing: the admin may publish anyway with
 *   a written reason, which the API stores and logs.
 * Used by: ModelsCard.
 * Calls: models.api.ts (publishModel).
 *
 * Example: mutate({ id: 'org01-esg-v3' }) -> 409 -> blocked = 'org01-esg-v3'
 *   (dialog opens); mutate({ id, overrideReason: 'Fixes number errors…' })
 *   -> Published.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { publishModel } from '../models.api';
import { isGateBlock } from '../models.labels';

export function usePublishModel() {
  const qc = useQueryClient();
  const [blocked, setBlocked] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: publishModel,
    onSuccess: () => {
      setBlocked(null);
      toast.success('Published');
      qc.invalidateQueries({ queryKey: ['models'] });
    },
    onError: (e, vars) => {
      if (isGateBlock(e) && !vars.overrideReason) setBlocked(vars.id);
      else toast.error((e as Error).message);
    },
  });
  return { ...mutation, blocked, closeBlocked: () => setBlocked(null) };
}
