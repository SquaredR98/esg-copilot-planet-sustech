/**
 * What: one row of the models table: name, base, overall score, leaks,
 *   status, and the buttons Results / Run tests / Publish.
 * Used by: ModelsCard.
 *
 * Example (org01, 23 Dec): org01-esg-v3 | qwen2.5:1.5b-instruct | 66% |
 *   0 | draft | [Results] [Run tests] [Publish]
 * Publish shows only for this org's own, unpublished versions, so the
 * shared 'base' row has none.
 */
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { TableCell, TableRow } from '@/components/ui/table';
import { formatScore } from '../models.labels';
import type { ModelRow } from '../models.types';

interface Props {
  m: ModelRow;
  selected: boolean;
  busy: boolean;
  onSelect: () => void;
  onTest: () => void;
  onPublish: () => void;
}

export function ModelTableRow({ m, ...p }: Props) {
  return (
    <TableRow data-state={p.selected ? 'selected' : undefined}>
      <TableCell className="font-medium">
        {m.id}
        {m.shared && (
          <Badge variant="outline" className="ml-2">
            shared
          </Badge>
        )}
      </TableCell>
      <TableCell>{m.baseModel}</TableCell>
      <TableCell>{formatScore(m.scores.overall)}</TableCell>
      <TableCell>{formatScore(m.scores.leakage_failures, true)}</TableCell>
      <TableCell>
        <Badge variant={m.status === 'published' ? 'default' : 'secondary'}>
          {m.status}
        </Badge>
      </TableCell>
      <TableCell className="space-x-2 text-right">
        <Button size="sm" variant="ghost" onClick={p.onSelect}>
          Results
        </Button>
        <Button size="sm" variant="ghost" onClick={p.onTest} disabled={p.busy}>
          Run tests
        </Button>
        {!m.shared && m.status !== 'published' && (
          <Button
            size="sm"
            variant="outline"
            onClick={p.onPublish}
            disabled={p.busy}
          >
            Publish
          </Button>
        )}
      </TableCell>
    </TableRow>
  );
}
