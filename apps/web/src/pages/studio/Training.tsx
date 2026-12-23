import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { api } from '@/lib/api';

export default function TrainingPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader
        title="Training"
        description={
          "Train your organisation's own version of the model on the " +
          'reviewed examples. Watch progress and loss live; cancel any time.'
        }
      />
      <TrainingJobCard />
    </div>
  );
}

const lossChart = {
  loss: { label: 'Training loss', color: 'var(--chart-1)' },
} satisfies ChartConfig;

interface Job {
  id: string;
  status: string;
  progress: number;
  lossHistory: { step: number; loss: number }[];
  gpu: string | null;
  costUsd: number;
}

function TrainingJobCard() {
  const [jobId, setJobId] = useState('');
  const job = useQuery({
    queryKey: ['job', jobId],
    queryFn: () => api<Job>(`/api/training-jobs/${jobId}`),
    enabled: jobId.startsWith('tj_'),
    refetchInterval: (q) =>
      ['queued', 'running'].includes(q.state.data?.status ?? '') ? 3000 : false,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>3. Train</CardTitle>
        <CardDescription>
          Pick Quick or Standard; you'll see the estimated time and cost before
          starting. TODO: start button (needs a dataset version).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Input
          placeholder="Training job id (tj_…)"
          value={jobId}
          onChange={(e) => setJobId(e.target.value.trim())}
          className="max-w-xs"
        />
        {job.data && (
          <>
            <div className="flex items-center gap-3 text-sm">
              <Badge>{job.data.status}</Badge>
              <Progress value={job.data.progress * 100} className="max-w-sm" />
              <span className="text-muted-foreground">
                {job.data.gpu ?? 'waiting for GPU'} · $
                {job.data.costUsd.toFixed(2)}
              </span>
            </div>
            <ChartContainer config={lossChart} className="h-56 w-full">
              <LineChart data={job.data.lossHistory}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="step" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} width={40} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Line
                  dataKey="loss"
                  stroke="var(--color-loss)"
                  dot={false}
                  strokeWidth={2}
                />
              </LineChart>
            </ChartContainer>
          </>
        )}
      </CardContent>
    </Card>
  );
}
