import type { ReactNode } from 'react';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

/** One number with a label. undefined = still loading (shows a skeleton). */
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
