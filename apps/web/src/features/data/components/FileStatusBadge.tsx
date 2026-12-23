/**
 * What: a file's status as a badge: reading (spinner) / failed / ready.
 * Used by: FilesCard.
 *
 * Example: status 'failed', summary.error 'no text found' -> red "failed"
 *   badge; hovering shows "no text found".
 */
import { Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { SourceFile } from '../data.types';

export function FileStatusBadge({ file }: { file: SourceFile }) {
  if (file.status === 'processing')
    return (
      <Badge variant="secondary">
        <Loader2 className="animate-spin" /> reading
      </Badge>
    );
  if (file.status === 'failed')
    return (
      <Badge variant="destructive" title={file.summary.error}>
        failed
      </Badge>
    );
  return <Badge variant="outline">ready</Badge>;
}
