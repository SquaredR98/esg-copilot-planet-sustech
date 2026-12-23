import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Loader2, Pencil, RotateCcw, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/layout/PageHeader';
import { StatCard } from '@/components/layout/StatCard';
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
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

// --- Shapes returned by the API ---

type Kind = 'qa' | 'not_found' | 'refuse';
type Status = 'kept' | 'approved' | 'removed';
type Example = {
  id: string;
  question: string;
  answer: string;
  quote: string | null;
  page: number | null;
  sourceNo: number | null;
  kind: Kind;
  status: Status;
  split: 'train' | 'test';
  fileName: string | null;
};
type Generation = {
  state: 'queued' | 'running' | 'done' | 'failed';
  total: number;
  done: number;
  kept: number;
  dropped: Record<string, number>;
  error?: string;
};
type ExamplesResponse = {
  rows: Example[];
  total: number;
  pageSize: number;
  groups: { kind: Kind; status: Status; split: string; n: number }[];
  generation: Generation | null;
};
type DatasetDetail = {
  current: { id: string; version: number; status: string } | null;
};

const KIND_LABEL: Record<Kind, string> = {
  qa: 'Question & answer',
  not_found: 'Not found',
  refuse: 'Off topic',
};
const KIND_HELP: Record<Kind, string> = {
  qa: 'Answers from source [n] and quotes it',
  not_found: 'The answering source was removed: must say not found',
  refuse: 'Not about ESG: must decline',
};
// "kept" in the database = waiting for review on screen.
const STATUS_TABS = [
  { value: 'all', label: 'All' },
  { value: 'kept', label: 'To review' },
  { value: 'approved', label: 'Approved' },
  { value: 'removed', label: 'Removed' },
] as const;

const busy = (g: Generation | null | undefined) =>
  g?.state === 'queued' || g?.state === 'running';

export default function ExamplesPage() {
  const datasets = useQuery({
    queryKey: ['datasets'],
    queryFn: () => api<{ id: string }[]>('/api/datasets'),
  });
  const datasetId = datasets.data?.[0]?.id ?? null;
  const detail = useQuery({
    queryKey: ['dataset', datasetId],
    enabled: !!datasetId,
    queryFn: () => api<DatasetDetail>(`/api/datasets/${datasetId}`),
  });
  const version = detail.data?.current ?? null;

  const [tab, setTab] = useState<string>('all');
  const [kind, setKind] = useState<Kind | ''>('');
  const [page, setPage] = useState(0);

  const params = new URLSearchParams({ page: String(page) });
  if (tab !== 'all') params.set('status', tab);
  if (kind) params.set('kind', kind);
  const ex = useQuery({
    queryKey: ['examples', version?.id, tab, kind, page],
    enabled: !!version,
    queryFn: () =>
      api<ExamplesResponse>(`/api/versions/${version!.id}/examples?${params}`),
    // While generating, ask again every 2 s.
    refetchInterval: (q) => (busy(q.state.data?.generation) ? 2000 : false),
  });

  const d = ex.data;
  const sum = (f: (g: ExamplesResponse['groups'][number]) => boolean) =>
    d?.groups.filter(f).reduce((s, g) => s + g.n, 0);
  // Examples the trainer will read (removed ones are skipped).
  const used = (split: string) =>
    sum((g) => g.split === split && g.status !== 'removed') ?? 0;
  const pages = d ? Math.max(1, Math.ceil(d.total / d.pageSize)) : 1;

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader
        title="Examples"
        description={
          'Questions and answers generated from your documents, each with ' +
          'its source and exact quote. Review them before training: the ' +
          'model learns exactly what is approved here.'
        }
      />

      {datasets.isSuccess && !version && (
        <Card>
          <CardContent className="py-10 text-center text-sm">
            Upload documents on the Data page first.
          </CardContent>
        </Card>
      )}

      {version && (
        <GenerateCard
          versionId={version.id}
          versionNo={version.version}
          ready={version.status === 'ready'}
          generation={d?.generation ?? null}
        />
      )}

      {d && (d.groups.length > 0 || tab !== 'all' || kind) && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard label="Examples" value={sum(() => true)} />
            <StatCard
              label="To review"
              value={sum((g) => g.status === 'kept')}
            />
            <StatCard
              label="Approved"
              value={sum((g) => g.status === 'approved')}
            />
            <StatCard
              label="Removed"
              value={sum((g) => g.status === 'removed')}
              hint="Not used for training"
            />
            <StatCard
              label="Train / test"
              value={d ? `${used('train')} / ${used('test')}` : undefined}
              hint="Test examples are never trained on"
            />
          </div>

          <Card>
            <CardHeader className="gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <Tabs
                  value={tab}
                  onValueChange={(v) => {
                    setTab(String(v));
                    setPage(0);
                  }}
                >
                  <TabsList>
                    {STATUS_TABS.map((t) => (
                      <TabsTrigger key={t.value} value={t.value}>
                        {t.label}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
                <select
                  aria-label="Kind"
                  className="h-8 rounded-md border bg-background px-2 text-sm"
                  value={kind}
                  onChange={(e) => {
                    setKind(e.target.value as Kind | '');
                    setPage(0);
                  }}
                >
                  <option value="">All kinds</option>
                  {(Object.keys(KIND_LABEL) as Kind[]).map((k) => (
                    <option key={k} value={k}>
                      {KIND_LABEL[k]}
                    </option>
                  ))}
                </select>
                <ApproveAll
                  versionId={version!.id}
                  count={sum((g) => g.status === 'kept') ?? 0}
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {d.rows.length === 0 && (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  Nothing here.
                </p>
              )}
              {d.rows.map((e) => (
                <ExampleItem key={e.id} e={e} />
              ))}
              {pages > 1 && (
                <div className="flex items-center justify-center gap-3 pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page === 0}
                    onClick={() => setPage(page - 1)}
                  >
                    Previous
                  </Button>
                  <span className="text-sm text-muted-foreground tabular-nums">
                    Page {page + 1} of {pages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page + 1 >= pages}
                    onClick={() => setPage(page + 1)}
                  >
                    Next
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

// --- Generate ---

function GenerateCard(props: {
  versionId: string;
  versionNo: number;
  ready: boolean;
  generation: Generation | null;
}) {
  const qc = useQueryClient();
  const [count, setCount] = useState(40);
  const [includeLibrary, setIncludeLibrary] = useState(true);
  const g = props.generation;

  const start = useMutation({
    mutationFn: () =>
      api(`/api/versions/${props.versionId}/examples/generate`, {
        method: 'POST',
        json: { count, includeLibrary },
      }),
    onSuccess: () => toast.success('Generating examples…'),
    onError: (e) => toast.error((e as Error).message),
    onSettled: () => qc.invalidateQueries({ queryKey: ['examples'] }),
  });
  const running = busy(g) || start.isPending;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Generate examples from version v{props.versionNo}</CardTitle>
        <CardDescription>
          A larger teacher model writes a question from each passage; the quote
          must pass the same check chat uses, or the example is dropped. Only
          files visible to all staff are used: whatever is trained into the
          model, any user could get out of it. Generating again replaces
          examples you have not approved.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1">
            <Label htmlFor="count">How many</Label>
            <select
              id="count"
              className="h-8 rounded-md border bg-background px-2 text-sm"
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
            >
              <option value={20}>20 (about 15 s)</option>
              <option value={40}>40 (about 30 s)</option>
              <option value={80}>80 (about 1 min)</option>
            </select>
          </div>
          <label className="flex h-8 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={includeLibrary}
              onChange={(e) => setIncludeLibrary(e.target.checked)}
            />
            Also use the shared ESG library
          </label>
          <Button
            onClick={() => start.mutate()}
            disabled={running || !props.ready}
          >
            {running ? <Loader2 className="animate-spin" /> : <Sparkles />}
            {running ? 'Generating…' : 'Generate'}
          </Button>
          {!props.ready && (
            <span className="text-sm text-muted-foreground">
              Waiting for files to be read.
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          Mix: about 70% question &amp; answer, 20% not found, 10% off topic.
          About 1 in 10 go to the test split.
        </p>

        {g && busy(g) && (
          <div className="space-y-1">
            <Progress value={Math.min(100, (g.done / g.total) * 100)} />
            <p className="text-xs text-muted-foreground tabular-nums">
              Tried {g.done}, kept {g.kept} of {g.total}
            </p>
          </div>
        )}
        {g?.state === 'done' && (
          <p className="text-sm">
            Last run: kept <b>{g.kept}</b> of {g.done} tried.
            {Object.keys(g.dropped).length > 0 &&
              ' Dropped: ' +
                Object.entries(g.dropped)
                  .map(([r, n]) => `${n} ${r}`)
                  .join(', ') +
                '.'}
          </p>
        )}
        {g?.state === 'failed' && (
          <p className="text-sm text-destructive">
            Generation failed: {g.error ?? 'unknown error'}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

// --- One example ---

function useExampleUpdate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: {
      id: string;
      status?: Status;
      question?: string;
      answer?: string;
    }) => {
      const { id, ...body } = v;
      return api(`/api/examples/${id}`, { method: 'PATCH', json: body });
    },
    onError: (e) => toast.error((e as Error).message),
    onSettled: () => qc.invalidateQueries({ queryKey: ['examples'] }),
  });
}

function ExampleItem({ e }: { e: Example }) {
  const update = useExampleUpdate();
  const [editing, setEditing] = useState(false);
  const set = (status: Status) => update.mutate({ id: e.id, status });

  return (
    <div
      className={cn(
        'space-y-2 rounded-lg border bg-card p-4',
        e.status === 'removed' && 'opacity-60',
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary" title={KIND_HELP[e.kind]}>
          {KIND_LABEL[e.kind]}
        </Badge>
        {e.split === 'test' && <Badge variant="outline">test</Badge>}
        {e.status === 'approved' && <Badge>approved</Badge>}
        {e.status === 'removed' && <Badge variant="destructive">removed</Badge>}
        <div className="ml-auto flex gap-1">
          {e.status !== 'approved' && e.status !== 'removed' && (
            <Button size="sm" variant="outline" onClick={() => set('approved')}>
              <Check /> Approve
            </Button>
          )}
          {e.kind === 'qa' && e.status !== 'removed' && (
            <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
              <Pencil /> Edit
            </Button>
          )}
          {e.status === 'removed' ? (
            <Button size="sm" variant="ghost" onClick={() => set('kept')}>
              <RotateCcw /> Restore
            </Button>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => set('removed')}>
              <X /> Remove
            </Button>
          )}
        </div>
      </div>

      <p className="font-medium">{e.question}</p>
      {e.kind === 'qa' ? (
        <>
          <p className="text-sm">
            {e.answer} <SourceNo n={e.sourceNo} />
          </p>
          <div
            className={cn(
              'rounded-md border-l-4 border-citation bg-citation-muted',
              'p-2 text-sm',
            )}
          >
            <SourceNo n={e.sourceNo} /> {e.fileName}
            {e.page != null && `, page ${e.page}`}
            <blockquote className="mt-1 text-muted-foreground italic">
              “{e.quote}”
            </blockquote>
          </div>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          Expected reply: {KIND_HELP[e.kind].split(': ')[1] ?? ''}
        </p>
      )}

      {editing && <EditDialog e={e} onClose={() => setEditing(false)} />}
    </div>
  );
}

function SourceNo({ n }: { n: number | null }) {
  return <span className="font-medium text-citation">[{n}]</span>;
}

function EditDialog({ e, onClose }: { e: Example; onClose: () => void }) {
  const update = useExampleUpdate();
  const [question, setQuestion] = useState(e.question);
  const [answer, setAnswer] = useState(e.answer);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit example</DialogTitle>
          <DialogDescription>
            Saving approves it. The source and quote stay the same, so keep the
            answer to what the quote supports.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="q">Question</Label>
            <Textarea
              id="q"
              value={question}
              onChange={(ev) => setQuestion(ev.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="a">Answer</Label>
            <Textarea
              id="a"
              rows={4}
              value={answer}
              onChange={(ev) => setAnswer(ev.target.value)}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Quote [{e.sourceNo}]: “{e.quote}”
          </p>
        </div>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            Cancel
          </DialogClose>
          <Button
            disabled={update.isPending || !question.trim() || !answer.trim()}
            onClick={() =>
              update.mutate(
                { id: e.id, question, answer, status: 'approved' },
                {
                  onSuccess: () => {
                    toast.success('Saved and approved');
                    onClose();
                  },
                },
              )
            }
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ApproveAll(props: { versionId: string; count: number }) {
  const qc = useQueryClient();
  const all = useMutation({
    mutationFn: () =>
      api<{ approved: number }>(
        `/api/versions/${props.versionId}/examples/approve-all`,
        { method: 'POST' },
      ),
    onSuccess: (r) => toast.success(`${r.approved} approved`),
    onError: (e) => toast.error((e as Error).message),
    onSettled: () => qc.invalidateQueries({ queryKey: ['examples'] }),
  });
  return (
    <Button
      className="ml-auto"
      variant="outline"
      size="sm"
      disabled={props.count === 0 || all.isPending}
      onClick={() => all.mutate()}
    >
      <Check /> Approve all to review ({props.count})
    </Button>
  );
}
