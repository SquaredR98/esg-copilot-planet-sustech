/**
 * What: one line per uploaded file: added / duplicate / error.
 * Used by: UploadCard.
 *
 * Example: [added] org01-energy-note.md  Added as version 3, being read…
 */
import { Badge } from '@/components/ui/badge';
import type { UploadResult } from '../data.types';

const BADGE = {
  added: 'default',
  duplicate: 'secondary',
  error: 'destructive',
} as const;

export function UploadResults({ results }: { results: UploadResult[] }) {
  if (results.length === 0) return null;
  return (
    <ul className="space-y-1 text-sm">
      {results.map((r) => (
        <li key={r.name} className="flex gap-2">
          <Badge variant={BADGE[r.outcome]}>{r.outcome}</Badge>
          <span className="font-medium">{r.name}</span>
          <span className="text-muted-foreground">{r.detail}</span>
        </li>
      ))}
    </ul>
  );
}
