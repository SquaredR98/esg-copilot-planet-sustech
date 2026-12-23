/**
 * What: one number with a label and an optional hint underneath.
 *   value undefined (or '') = still loading: shows a grey skeleton bar.
 * Used by: Admin overview and the Data / Examples stat rows.
 *
 * Example (real, org01 overview): label 'Questions', value 18,
 *   hint '2 active days'.
 */
import type { ReactNode } from 'react';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export function StatCard(props: {
  label: string;
  value: ReactNode | undefined;
  hint?: ReactNode;
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription>{props.label}</CardDescription>
        {props.value === undefined || props.value === '' ? (
          <Skeleton className="h-7 w-24" />
        ) : (
          <CardTitle className="truncate text-2xl tabular-nums">
            {props.value}
          </CardTitle>
        )}
        {props.hint && (
          <p className="text-xs text-muted-foreground">{props.hint}</p>
        )}
      </CardHeader>
    </Card>
  );
}
