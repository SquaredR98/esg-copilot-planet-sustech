import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';

type Overview = {
  days: number;
  perDay: { day: string; questions: number; avgMs: number }[];
  byStatus: { status: string; n: number }[];
  totalQuestions: number;
  latencyMs: { p50: number; p95: number };
  feedback: { up: number; down: number };
  training: { total: number; running: number; costUsd: number };
  liveModel: string | null;
};

const STATUS_LABEL: Record<string, string> = {
  answered: 'Answered',
  partial: 'Partly answered',
  not_found: 'Not found',
  needs_clarification: 'Asked to clarify',
  refused: 'Off topic',
};

const perDayChart = {
  questions: { label: 'Questions', color: 'var(--chart-1)' },
} satisfies ChartConfig;

const pct = (n: number, of: number) =>
  of ? `${Math.round((n / of) * 100)}%` : '–';

export default function OverviewPage() {
  const q = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => api<Overview>('/api/admin/overview'),
  });
  const d = q.data;
  const notFound = d?.byStatus.find((s) => s.status === 'not_found')?.n ?? 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader
        title="Overview"
        description={`Your organisation, last ${d?.days ?? 14} days.`}
      />
      {q.isError && (
        <p className="text-sm text-destructive">{q.error.message}</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          label="Questions"
          value={d?.totalQuestions}
          hint={d ? `${d.perDay.length} active days` : undefined}
        />
        <Kpi
          label="Not-found rate"
          value={d ? pct(notFound, d.totalQuestions) : undefined}
          hint="Lower is better, unless the data truly lacks it"
        />
        <Kpi
          label="Response time p50 / p95"
          value={
            d ? `${fmtMs(d.latencyMs.p50)} / ${fmtMs(d.latencyMs.p95)}` : ''
          }
          hint="Half / 95% of answers were this fast"
        />
        <Kpi
          label="Feedback"
          value={d ? `👍 ${d.feedback.up} · 👎 ${d.feedback.down}` : ''}
          hint="Thumbs on answers"
        />
        <Kpi
          label="Live model"
          value={d ? (d.liveModel ?? 'Base model') : undefined}
          hint="What your users chat with"
        />
        <Kpi
          label="Training jobs"
          value={d?.training.total}
          hint={d ? `${d.training.running} queued or running` : undefined}
        />
        <Kpi
          label="Training cost"
          value={d ? `$${d.training.costUsd.toFixed(2)}` : undefined}
          hint="GPU time, all jobs"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Questions per day</CardTitle>
          </CardHeader>
          <CardContent>
            {!d ? (
              <Skeleton className="h-56 w-full" />
            ) : d.perDay.length === 0 ? (
              <Empty text="No questions asked yet." />
            ) : (
              <ChartContainer config={perDayChart} className="h-56 w-full">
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
        <Card>
          <CardHeader>
            <CardTitle>How questions ended</CardTitle>
            <CardDescription>Share of all answers</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {!d ? (
              <Skeleton className="h-40 w-full" />
            ) : d.byStatus.length === 0 ? (
              <Empty text="Nothing yet." />
            ) : (
              d.byStatus.map((s) => (
                <div key={s.status} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span>{STATUS_LABEL[s.status] ?? s.status}</span>
                    <span className="text-muted-foreground tabular-nums">
                      {s.n} · {pct(s.n, d.totalQuestions)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-muted">
                    <div
                      className="h-2 rounded-full bg-primary"
                      style={{ width: pct(s.n, d.totalQuestions) }}
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function fmtMs(ms: number) {
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`;
}

function Kpi(props: {
  label: string;
  value: string | number | undefined;
  hint?: string;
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

function Empty({ text }: { text: string }) {
  return (
    <p className="py-12 text-center text-sm text-muted-foreground">{text}</p>
  );
}
