import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api';

export default function DataPage() {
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
      <UploadCard />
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
