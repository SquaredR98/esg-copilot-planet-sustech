/**
 * What: the buttons on an example card: Approve, Edit (qa only), Remove or
 *   Restore.
 * Used by: ExampleItem.
 * Uses: hooks/use-update-example.
 *
 * Which buttons (status -> buttons):
 *   kept     -> Approve, Edit, Remove
 *   approved -> Edit, Remove
 *   removed  -> Restore (back to kept)
 */
import { Check, Pencil, RotateCcw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Example, Status } from '../examples.types';
import { useUpdateExample } from '../hooks/use-update-example';

export function ExampleActions(props: { e: Example; onEdit: () => void }) {
  const update = useUpdateExample();
  const { e } = props;
  const set = (status: Status) => update.mutate({ id: e.id, status });
  const isRemoved = e.status === 'removed';
  return (
    <div className="ml-auto flex gap-1">
      {e.status === 'kept' && (
        <Button size="sm" variant="outline" onClick={() => set('approved')}>
          <Check /> Approve
        </Button>
      )}
      {e.kind === 'qa' && !isRemoved && (
        <Button size="sm" variant="ghost" onClick={props.onEdit}>
          <Pencil /> Edit
        </Button>
      )}
      {isRemoved ? (
        <Button size="sm" variant="ghost" onClick={() => set('kept')}>
          <RotateCcw /> Restore
        </Button>
      ) : (
        <Button size="sm" variant="ghost" onClick={() => set('removed')}>
          <X /> Remove
        </Button>
      )}
    </div>
  );
}
