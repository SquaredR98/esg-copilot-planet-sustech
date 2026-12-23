/**
 * What: the "Upload documents" card: pick files, choose who can see them,
 *   upload, see each outcome.
 * Used by: DataPage.
 * Uses: DropZone, UploadResults, hooks/use-upload-files.
 *
 * Example: choose org01-energy-note.md, "All staff", click Upload 1
 *   -> toast "1 of 1 file(s) added"; the line "added … version 3".
 */
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { ACCESS_GROUP_LABEL } from '../data.labels';
import { useUploadFiles } from '../hooks/use-upload-files';
import { DropZone } from './DropZone';
import { UploadResults } from './UploadResults';

export function UploadCard({ datasetId }: { datasetId: string | null }) {
  const [files, setFiles] = useState<File[]>([]);
  const [group, setGroup] = useState('all_staff');
  const { upload, results } = useUploadFiles(datasetId);
  const start = () =>
    upload.mutate({ files, group }, { onSuccess: () => setFiles([]) });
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
        <DropZone files={files} onPick={setFiles} />
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1">
            <Label htmlFor="group">Who can see these files</Label>
            <select
              id="group"
              className="h-8 rounded-md border bg-background px-2 text-sm"
              value={group}
              onChange={(e) => setGroup(e.target.value)}
            >
              {Object.entries(ACCESS_GROUP_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <Button onClick={start} disabled={!files.length || upload.isPending}>
            {upload.isPending && <Loader2 className="animate-spin" />}
            {upload.isPending ? 'Uploading…' : `Upload ${files.length || ''}`}
          </Button>
        </div>
        <UploadResults results={results} />
      </CardContent>
    </Card>
  );
}
