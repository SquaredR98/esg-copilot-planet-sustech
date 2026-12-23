/**
 * What: changes one example (approve, remove, restore, or edit the text).
 * Used by: ExampleActions, EditExampleDialog.
 * Calls: examples.api.ts (updateExample).
 *
 * Example: mutate({ id: 'ex_b65cdd60087f', status: 'removed' }) -> the list
 *   reloads and the card shows "removed".
 * An edit also rebuilds what the trainer reads (see the API's
 * modules/examples/edit-example.service.ts).
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { updateExample } from '../examples.api';

export function useUpdateExample() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateExample,
    onError: (e) => toast.error((e as Error).message),
    onSettled: () => qc.invalidateQueries({ queryKey: ['examples'] }),
  });
}
