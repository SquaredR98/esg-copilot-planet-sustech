/**
 * What: the yellow "N warning(s) while reading" card; nothing if none.
 * Used by: DataPage.
 *
 * Example (text written by apps/worker/src/ingest/parsers.ts):
 *   [{ file: 'scan.pdf', text: 'page 3: no text layer (scanned?), skipped' }]
 *   -> "1 warning(s) while reading" / "scan.pdf: page 3: no text layer …"
 */
import { TriangleAlert } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { VersionSummary } from '../data.types';

export function ReadWarnings(props: {
  warnings: VersionSummary['warnings'] | undefined;
}) {
  if (!props.warnings?.length) return null;
  return (
    <Card className="border-citation bg-citation-muted">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TriangleAlert className="size-4 text-citation" />
          {props.warnings.length} warning(s) while reading
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="space-y-1 text-sm">
          {props.warnings.map((w, i) => (
            <li key={i}>
              <span className="font-medium">{w.file}:</span> {w.text}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
