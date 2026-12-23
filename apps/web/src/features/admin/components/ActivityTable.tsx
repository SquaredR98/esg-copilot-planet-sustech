/**
 * What: the activity log as a table: when, action, user, target, detail.
 * Used by: ActivityPage.
 *
 * Example row (real): 23/12/2026, 10:40 | example.edit | admin@org01.test
 *   | ex_b65cdd60087f | –
 * Red actions: see isWarning in admin.labels.ts.
 */
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { isWarning } from '../admin.labels';
import type { ActivityEntry } from '../admin.types';

const COLUMNS = ['When', 'Action', 'User', 'Target', 'Detail'];

export function ActivityTable({ entries }: { entries: ActivityEntry[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {COLUMNS.map((c) => (
            <TableHead key={c}>{c}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((r) => (
          <TableRow key={r.id}>
            <TableCell className="whitespace-nowrap tabular-nums">
              {new Date(r.createdAt).toLocaleString()}
            </TableCell>
            <TableCell>
              <Badge variant={isWarning(r) ? 'destructive' : 'secondary'}>
                {r.action}
              </Badge>
            </TableCell>
            <TableCell className="text-xs">{r.userEmail ?? '–'}</TableCell>
            <TableCell className="font-mono text-xs">
              {r.target ?? '–'}
            </TableCell>
            <TableCell className="max-w-xs truncate text-xs">
              {Object.keys(r.detail).length ? JSON.stringify(r.detail) : '–'}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
