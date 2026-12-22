/**
 * Training studio — the non-engineer flow:
 *   1. Data: create a dataset, upload files            (wired)
 *   2. Review: generated Q&A examples, edit/remove      (TODO Day 2)
 *   3. Train: preset + estimate, progress + loss chart  (chart polls the job)
 *   4. Compare & publish: scores side by side, gate     (publish wired)
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { api, ApiError } from '@/lib/api';

export default function StudioPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <UploadCard />
      <Card>
        <CardHeader>
          <CardTitle>2. Review training examples</CardTitle>
          <CardDescription>
            Generated question/answer pairs with their source page. Edit, remove
            or approve before training.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          TODO (Day 2)
        </CardContent>
      </Card>
      <TrainingJobCard />
      <ModelsCard />
    </div>
  );
}

function UploadCard() {
  const [datasetId, setDatasetId] = useState<string | null>(null);
  const [files, setFiles] = useState<FileList | null>(null);
  const [accessGroup, setAccessGroup] = useState('all_staff');

  const upload = useMutation({
    mutationFn: async () => {
      const id =
        datasetId ??
        (
          await api<{ id: string }>('/api/datasets', {
            method: 'POST',
            json: { name: 'Default' },
          })
        ).id;
      setDatasetId(id);
      const results = [];
      for (const f of Array.from(files ?? [])) {
        const form = new FormData();
        // fields before the file, so the server sees them
        form.append('accessGroup', accessGroup);
        form.append('file', f);
        results.push({
          name: f.name,
          ...(await api<{ duplicate: boolean }>(`/api/datasets/${id}/files`, {
            method: 'POST',
            body: form,
          })),
        });
      }
      return results;
    },
    onSuccess: (r) => {
      const duplicates = r.filter((x) => x.duplicate).length;
      toast.success(
        `${r.length - duplicates} uploaded, ${duplicates} already present`,
      );
    },
    onError: (e) => toast.error((e as Error).message),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>1. Upload data</CardTitle>
        <CardDescription>
          PDF, DOCX, XLSX/CSV, Markdown/TXT. Personal data is masked
          automatically; identical files are skipped.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-end gap-4">
        <div className="space-y-1">
          <Label htmlFor="files">Files</Label>
          <Input
            id="files"
            type="file"
            multiple
            accept=".pdf,.docx,.xlsx,.csv,.md,.txt,.jsonl"
            onChange={(e) => setFiles(e.target.files)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="group">Who can see these files</Label>
          <select
            id="group"
            className="h-8 rounded-md border bg-background px-2 text-sm"
            value={accessGroup}
            onChange={(e) => setAccessGroup(e.target.value)}
          >
            <option value="all_staff">All staff</option>
            <option value="finance">Finance only</option>
          </select>
        </div>
        <Button
          onClick={() => upload.mutate()}
          disabled={!files?.length || upload.isPending}
        >
          {upload.isPending ? 'Uploading…' : 'Upload'}
        </Button>
        {/* TODO: data summary — pages read, scanned pages skipped,
            emails masked, warnings */}
      </CardContent>
    </Card>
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

interface ModelRow {
  id: string;
  baseModel: string;
  status: string;
  scores: Record<string, number>;
  shared: boolean;
}

function ModelsCard() {
  const qc = useQueryClient();
  const models = useQuery({
    queryKey: ['models'],
    queryFn: () => api<ModelRow[]>('/api/models'),
  });
  const publish = useMutation({
    mutationFn: (id: string) =>
      api(`/api/models/${id}/publish`, { method: 'POST', json: {} }),
    onSuccess: () => {
      toast.success('Published');
      qc.invalidateQueries({ queryKey: ['models'] });
    },
    onError: (e) =>
      toast.error(
        e instanceof ApiError && e.status === 409
          ? // TODO: override-with-reason dialog
            'Blocked by the quality gate: this version scores worse ' +
              'than the current one.'
          : (e as Error).message,
      ),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>4. Compare & publish</CardTitle>
        <CardDescription>
          A version that scores worse than the current one can't be published
          without an admin reason.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Version</TableHead>
              <TableHead>Base</TableHead>
              <TableHead>Overall</TableHead>
              <TableHead>Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {models.data?.map((m) => (
              <TableRow key={m.id}>
                <TableCell className="font-medium">
                  {m.id}
                  {m.shared && (
                    <Badge variant="outline" className="ml-2">
                      shared
                    </Badge>
                  )}
                </TableCell>
                <TableCell>{m.baseModel}</TableCell>
                <TableCell>
                  {m.scores.overall != null
                    ? `${Math.round(m.scores.overall * 100)}%`
                    : '—'}
                </TableCell>
                <TableCell>
                  <Badge
                    variant={m.status === 'published' ? 'default' : 'secondary'}
                  >
                    {m.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  {!m.shared && m.status !== 'published' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => publish.mutate(m.id)}
                      disabled={publish.isPending}
                    >
                      Publish
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
