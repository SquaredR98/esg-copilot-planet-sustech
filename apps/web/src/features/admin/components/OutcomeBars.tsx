/**
 * What: "How questions ended": one bar per answer status, as a share.
 * Used by: OverviewPage.
 *
 * Example (real ~10:40): Answered 5 · 28% | Asked to clarify 4 · 22% |
 *   Not found 9 · 50%
 */
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatPercent, OUTCOME_LABEL } from '../admin.labels';
import type { Overview } from '../admin.types';
import { EmptyNote } from './EmptyNote';

export function OutcomeBars({ d }: { d: Overview | undefined }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>How questions ended</CardTitle>
        <CardDescription>Share of all answers</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {!d ? (
          <Skeleton className="h-40 w-full" />
        ) : d.byStatus.length === 0 ? (
          <EmptyNote text="Nothing yet." />
        ) : (
          d.byStatus.map((s) => {
            const share = formatPercent(s.n, d.totalQuestions);
            return (
              <div key={s.status} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span>{OUTCOME_LABEL[s.status] ?? s.status}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {s.n} · {share}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-muted">
                  <div
                    className="h-2 rounded-full bg-primary"
                    style={{ width: share }}
                  />
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
