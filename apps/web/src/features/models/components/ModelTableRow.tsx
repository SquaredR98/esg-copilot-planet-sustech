/**
 * What: one row of the models table.
 * Used by: ModelsCard.
 *
 * Example (org01, real 23 Dec):
 *   base [shared] | qwen2.5:1.5b-instruct | — | published |
 * The Publish button shows only for this org's own, unpublished versions,
 * so the shared 'base' row has none.
 */
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { TableCell, TableRow } from '@/components/ui/table';
import { formatOverall } from '../models.labels';
import type { ModelRow } from '../models.types';

interface Props {
  m: ModelRow;
  onPublish: (id: string) => void;
  busy: boolean;
}

export function ModelTableRow({ m, onPublish, busy }: Props) {
  return (
    <TableRow>
      <TableCell className="font-medium">
        {m.id}
        {m.shared && (
          <Badge variant="outline" className="ml-2">
            shared
          </Badge>
        )}
      </TableCell>
      <TableCell>{m.baseModel}</TableCell>
      <TableCell>{formatOverall(m.scores)}</TableCell>
      <TableCell>
        <Badge variant={m.status === 'published' ? 'default' : 'secondary'}>
          {m.status}
        </Badge>
      </TableCell>
      <TableCell className="text-right">
        {!m.shared && m.status !== 'published' && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => onPublish(m.id)}
            disabled={busy}
          >
            Publish
          </Button>
        )}
      </TableCell>
    </TableRow>
  );
}
