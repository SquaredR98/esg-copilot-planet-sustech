/**
 * What: bar chart of questions per day (last 14 days).
 * Used by: OverviewPage.
 * Uses: the shadcn chart wrapper around recharts.
 *
 * Example (real): 2026-12-22: 4, 2026-12-23: 14.
 */
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { Skeleton } from '@/components/ui/skeleton';
import type { Overview } from '../admin.types';
import { EmptyNote } from './EmptyNote';

const CHART = {
  questions: { label: 'Questions', color: 'var(--chart-1)' },
} satisfies ChartConfig;

export function QuestionsPerDayChart({ d }: { d: Overview | undefined }) {
  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle>Questions per day</CardTitle>
      </CardHeader>
      <CardContent>
        {!d ? (
          <Skeleton className="h-56 w-full" />
        ) : d.perDay.length === 0 ? (
          <EmptyNote text="No questions asked yet." />
        ) : (
          <ChartContainer config={CHART} className="h-56 w-full">
            <BarChart data={d.perDay}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="day" tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} width={32} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar
                dataKey="questions"
                fill="var(--color-questions)"
                radius={4}
              />
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
