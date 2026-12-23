/**
 * What: "Approve all to review (N)" button; disabled when N is 0.
 * Used by: ExampleFilters.
 * Uses: hooks/use-approve-all.
 *
 * Example (org01 v3): "Approve all to review (39)" -> toast "39 approved".
 */
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useApproveAll } from '../hooks/use-approve-all';

export function ApproveAllButton(props: { versionId: string; count: number }) {
  const approve = useApproveAll(props.versionId);
  return (
    <Button
      className="ml-auto"
      variant="outline"
      size="sm"
      disabled={props.count === 0 || approve.isPending}
      onClick={() => approve.mutate()}
    >
      <Check /> Approve all to review ({props.count})
    </Button>
  );
}
