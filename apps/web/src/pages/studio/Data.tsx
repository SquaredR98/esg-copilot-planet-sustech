import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileUp, Loader2, Trash2, TriangleAlert } from 'lucide-react';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

// --- Shapes returned by /api/datasets/:id and /api/library ---

type FileSummary = {
  pages?: number;
  passages?: number;
  masked?: Record<string, number>;
  warnings?: string[];
  error?: string;
};
type SourceFile = {
  id: string;
  fileName: string;
  accessGroup: string;
  pageCount: number;
  status: 'processing' | 'ready' | 'failed';
  summary: FileSummary;
  createdAt: string;
};
type VersionSummary = {
  files: number;
  processing: number;
  failed: number;
  pages: number;
  passages: number;
  masked: Record<string, number>;
  warnings: { file: string; text: string }[];
};
type Version = {
  id: string;
  version: number;
  status: 'processing' | 'ready' | 'failed' | 'deleted';
  fileIds: string[];
  summary: Partial<VersionSummary>;
  createdAt: string;
};
type DatasetDetail = {
  dataset: { id: string; name: string };
  current: Version | null;
  versions: Version[];
  files: SourceFile[];
};

const GROUP_LABEL: Record<string, string> = {
  all_staff: 'All staff',
  finance: 'Finance only',
};
const ACCEPT = '.pdf,.docx,.xlsx,.csv,.md,.txt,.jsonl';

const maskedText = (m: Record<string, number> | undefined) =>
  m && Object.keys(m).length
    ? Object.entries(m)
        .map(([k, n]) => `${n} ${k.toLowerCase()}`)
        .join(', ')
    : 'none';

export default function DataPage() {
  // One dataset per organisation for now; created on the first upload.
  const datasets = useQuery({
    queryKey: ['datasets'],
    queryFn: () => api<{ id: string; name: string }[]>('/api/datasets'),
  });
  const datasetId = datasets.data?.[0]?.id ?? null;

  const detail = useQuery({
    queryKey: ['dataset', datasetId],
    enabled: !!datasetId,
    queryFn: () => api<DatasetDetail>(`/api/datasets/${datasetId}`),
    // While the worker is reading files, ask again every 2 s.
    refetchInterval: (q) =>
      q.state.data?.files.some((f) => f.status === 'processing') ? 2000 : false,
  });

  const d = detail.data;
  const s = d?.current?.summary;
  const noData = datasets.isSuccess && !datasetId;

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader
        title="Data"
        description={
          "Upload your organisation's documents. They are read, cleaned " +
          'and masked, and can be asked about right away; training is ' +
          'optional.'
        }
      />

      <UploadCard datasetId={datasetId} />

      {!noData && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <StatCard
            label="Current version"
            value={d ? (d.current ? `v${d.current.version}` : '–') : undefined}
            hint={d?.current && <VersionBadge v={d.current} current />}
          />
          <StatCard label="Files" value={d ? (s?.files ?? 0) : undefined} />
          <StatCard
            label="Pages read"
            value={d ? (s?.pages ?? 0) : undefined}
          />
          <StatCard
            label="Passages"
            value={d ? (s?.passages ?? 0) : undefined}
            hint="Searchable pieces of text"
          />
          <StatCard
            label="Personal data masked"
            value={d ? maskedText(s?.masked) : undefined}
            hint="Replaced before storing"
          />
        </div>
      )}

      {!!s?.warnings?.length && (
        <Card className="border-citation bg-citation-muted">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TriangleAlert className="size-4 text-citation" />
              {s.warnings.length} warning(s) while reading
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1 text-sm">
              {s.warnings.map((w, i) => (
                <li key={i}>
                  <span className="font-medium">{w.file}:</span> {w.text}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {d && <FilesCard files={d.files} datasetId={d.dataset.id} />}
      {d && <VersionsCard versions={d.versions} current={d.current} />}
      <LibraryCard />
    </div>
  );
}

// --- Upload ---

type UploadResult = {
  name: string;
  outcome: 'added' | 'duplicate' | 'error';
  detail: string;
};

function UploadCard({ datasetId }: { datasetId: string | null }) {
  const qc = useQueryClient();
  const [files, setFiles] = useState<File[]>([]);
  const [accessGroup, setAccessGroup] = useState('all_staff');
  const [dragging, setDragging] = useState(false);
  const [results, setResults] = useState<UploadResult[]>([]);

  const upload = useMutation({
    mutationFn: async () => {
      const id =
        datasetId ??
        (
          await api<{ id: string }>('/api/datasets', {
            method: 'POST',
            json: { name: 'Main' },
          })
        ).id;
      const out: UploadResult[] = [];
      // One at a time: each upload makes the next version.
      for (const f of files) {
        const form = new FormData();
        form.append('accessGroup', accessGroup); // fields before the file
        form.append('file', f);
        try {
          const r = await api<{ duplicate: boolean; version?: number }>(
            `/api/datasets/${id}/files`,
            { method: 'POST', body: form },
          );
          out.push(
            r.duplicate
              ? {
                  name: f.name,
                  outcome: 'duplicate',
                  detail: 'Already uploaded, nothing changed',
                }
              : {
                  name: f.name,
                  outcome: 'added',
                  detail: `Added as version ${r.version}, being read…`,
                },
          );
        } catch (e) {
          // One bad file does not stop the rest.
          out.push({
            name: f.name,
            outcome: 'error',
            detail: (e as Error).message,
          });
        }
      }
      return out;
    },
    onSuccess: (r) => {
      setResults(r);
      setFiles([]);
      const added = r.filter((x) => x.outcome === 'added').length;
      toast.success(`${added} of ${r.length} file(s) added`);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['datasets'] });
      void qc.invalidateQueries({ queryKey: ['dataset'] });
    },
  });

  const pick = (list: FileList | null) => setFiles(Array.from(list ?? []));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Upload documents</CardTitle>
        <CardDescription>
          PDF, DOCX, XLSX/CSV, Markdown/TXT. Personal data is masked
          automatically; identical files are skipped. Every upload creates a new
          version.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            pick(e.dataTransfer.files);
          }}
          className={cn(
            'flex cursor-pointer flex-col items-center gap-2 rounded-lg',
            'border-2 border-dashed p-8 text-center transition-colors',
            dragging ? 'border-primary bg-accent' : 'hover:bg-muted/50',
          )}
        >
          <FileUp className="size-8 text-muted-foreground" />
          <span className="text-sm">
            {files.length
              ? files.map((f) => f.name).join(', ')
              : 'Drop files here, or click to choose'}
          </span>
          <input
            type="file"
            multiple
            accept={ACCEPT}
            className="sr-only"
            onChange={(e) => pick(e.target.files)}
          />
        </label>

        <div className="flex flex-wrap items-end gap-4">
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
            disabled={!files.length || upload.isPending}
          >
            {upload.isPending && <Loader2 className="animate-spin" />}
            {upload.isPending ? 'Uploading…' : `Upload ${files.length || ''}`}
          </Button>
        </div>

        {results.length > 0 && (
          <ul className="space-y-1 text-sm">
            {results.map((r) => (
              <li key={r.name} className="flex gap-2">
                <Badge
                  variant={
                    r.outcome === 'error'
                      ? 'destructive'
                      : r.outcome === 'added'
                        ? 'default'
                        : 'secondary'
                  }
                >
                  {r.outcome}
                </Badge>
                <span className="font-medium">{r.name}</span>
                <span className="text-muted-foreground">{r.detail}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

// --- Files in the current version ---

function FileStatus({ f }: { f: SourceFile }) {
  if (f.status === 'processing')
    return (
      <Badge variant="secondary">
        <Loader2 className="animate-spin" /> reading
      </Badge>
    );
  if (f.status === 'failed')
    return (
      <Badge variant="destructive" title={f.summary.error}>
        failed
      </Badge>
    );
  return <Badge variant="outline">ready</Badge>;
}

function FilesCard(props: { files: SourceFile[]; datasetId: string }) {
  const [toDelete, setToDelete] = useState<SourceFile | null>(null);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Files in the current version</CardTitle>
        <CardDescription>
          What chat can find and cite for your organisation.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {props.files.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No files yet. Upload one above.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>File</TableHead>
                <TableHead>Who can see</TableHead>
                <TableHead className="text-right">Pages</TableHead>
                <TableHead className="text-right">Passages</TableHead>
                <TableHead>Masked</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Uploaded</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {props.files.map((f) => (
                <TableRow key={f.id}>
                  <TableCell className="max-w-64 truncate font-medium">
                    {f.fileName}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">
                      {GROUP_LABEL[f.accessGroup] ?? f.accessGroup}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {f.summary.pages ?? '–'}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {f.summary.passages ?? '–'}
                  </TableCell>
                  <TableCell className="text-xs">
                    {maskedText(f.summary.masked)}
                  </TableCell>
                  <TableCell>
                    <FileStatus f={f} />
                  </TableCell>
                  <TableCell className="text-xs whitespace-nowrap">
                    {new Date(f.createdAt).toLocaleString()}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete ${f.fileName}`}
                      onClick={() => setToDelete(f)}
                    >
                      <Trash2 />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
      <DeleteDialog file={toDelete} onClose={() => setToDelete(null)} />
    </Card>
  );
}

function DeleteDialog(props: { file: SourceFile | null; onClose: () => void }) {
  const qc = useQueryClient();
  const del = useMutation({
    mutationFn: (id: string) =>
      api<{ retiredVersions: number[]; created: number[] }>(
        `/api/files/${id}`,
        { method: 'DELETE' },
      ),
    onSuccess: (r) => {
      toast.success(
        `Deleted. Retired v${r.retiredVersions.join(', v')}; ` +
          `now on v${r.created.join(', v')}.`,
      );
      props.onClose();
    },
    onError: (e) => toast.error((e as Error).message),
    onSettled: () => qc.invalidateQueries({ queryKey: ['dataset'] }),
  });
  return (
    <Dialog open={!!props.file} onOpenChange={(o) => !o && props.onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {props.file?.fileName}?</DialogTitle>
          <DialogDescription>
            Chat stops finding it at once, the stored file is removed, and every
            version that used it is retired. Models trained on those versions
            should be retrained. This is logged and cannot be undone (you can
            upload the file again).
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            Cancel
          </DialogClose>
          <Button
            variant="destructive"
            disabled={del.isPending}
            onClick={() => props.file && del.mutate(props.file.id)}
          >
            {del.isPending && <Loader2 className="animate-spin" />}
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// --- Version history ---

function VersionBadge({ v, current }: { v: Version; current?: boolean }) {
  if (v.status === 'deleted')
    return <Badge variant="destructive">retired</Badge>;
  if (v.status === 'processing')
    return <Badge variant="secondary">processing</Badge>;
  return (
    <Badge variant={current ? 'default' : 'outline'}>
      {current ? 'current · ready' : 'ready'}
    </Badge>
  );
}

function VersionsCard(props: { versions: Version[]; current: Version | null }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Version history</CardTitle>
        <CardDescription>
          Each upload or deletion makes a new version. Training always uses one
          exact version, so results can be traced back to the data.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Version</TableHead>
              <TableHead className="text-right">Files</TableHead>
              <TableHead className="text-right">Passages</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {props.versions.map((v) => (
              <TableRow
                key={v.id}
                className={cn(v.status === 'deleted' && 'opacity-60')}
              >
                <TableCell className="font-medium">v{v.version}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {v.fileIds.length}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {v.summary.passages ?? '–'}
                </TableCell>
                <TableCell>
                  <VersionBadge v={v} current={v.id === props.current?.id} />
                </TableCell>
                <TableCell className="text-xs whitespace-nowrap">
                  {new Date(v.createdAt).toLocaleString()}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

// --- Shared ESG library (read only) ---

function LibraryCard() {
  const lib = useQuery({
    queryKey: ['library'],
    queryFn: () => api<(SourceFile & { passages: number })[]>('/api/library'),
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle>Shared ESG library</CardTitle>
        <CardDescription>
          Public BRSR and GRI documents every organisation can ask about.
          Managed by the platform, read only.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>File</TableHead>
              <TableHead className="text-right">Pages</TableHead>
              <TableHead className="text-right">Passages</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lib.data?.map((f) => (
              <TableRow key={f.id}>
                <TableCell className="font-medium">{f.fileName}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {f.pageCount}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {f.passages}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
