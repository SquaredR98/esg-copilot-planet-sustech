/**
 * What: the table of files in the current version, each with a delete
 *   button (which opens DeleteFileDialog).
 * Used by: DataPage.
 * Uses: FileStatusBadge, DeleteFileDialog.
 *
 * Example row (real): org01-energy-note.md | All staff | 1 | 1 |
 *   1 email, 1 phone | ready | 23/12/2026, … | [delete]
 */
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ACCESS_GROUP_LABEL, describeMasked } from '../data.labels';
import type { SourceFile } from '../data.types';
import { DeleteFileDialog } from './DeleteFileDialog';
import { FileStatusBadge } from './FileStatusBadge';

const COLUMNS = [
  'File',
  'Who can see',
  'Pages',
  'Passages',
  'Masked',
  'Status',
  'Uploaded',
  '',
];
const NUMERIC = new Set(['Pages', 'Passages']);

export function FilesCard({ files }: { files: SourceFile[] }) {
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
        {files.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No files yet. Upload one above.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                {COLUMNS.map((c) => (
                  <TableHead
                    key={c}
                    className={NUMERIC.has(c) ? 'text-right' : ''}
                  >
                    {c}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {files.map((f) => (
                <FileRow key={f.id} file={f} onDelete={() => setToDelete(f)} />
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
      <DeleteFileDialog file={toDelete} onClose={() => setToDelete(null)} />
    </Card>
  );
}

function FileRow({
  file: f,
  onDelete,
}: {
  file: SourceFile;
  onDelete: () => void;
}) {
  return (
    <TableRow>
      <TableCell className="max-w-64 truncate font-medium">
        {f.fileName}
      </TableCell>
      <TableCell>
        <Badge variant="secondary">
          {ACCESS_GROUP_LABEL[f.accessGroup] ?? f.accessGroup}
        </Badge>
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {f.summary.pages ?? '–'}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {f.summary.passages ?? '–'}
      </TableCell>
      <TableCell className="text-xs">
        {describeMasked(f.summary.masked)}
      </TableCell>
      <TableCell>
        <FileStatusBadge file={f} />
      </TableCell>
      <TableCell className="text-xs whitespace-nowrap">
        {new Date(f.createdAt).toLocaleString()}
      </TableCell>
      <TableCell>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Delete ${f.fileName}`}
          onClick={onDelete}
        >
          <Trash2 />
        </Button>
      </TableCell>
    </TableRow>
  );
}
