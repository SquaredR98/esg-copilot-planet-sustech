/**
 * What: the version history table (retired versions greyed out).
 * Used by: DataPage.
 * Uses: VersionBadge.
 *
 * Example (org01, real): v3 | 1 file | 1 passage | current · ready
 *                        v2 | 0     | 0         | ready
 *                        v1 | 1     | 0         | retired (passages deleted)
 */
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
import { cn } from '@/lib/utils';
import type { Version } from '../data.types';
import { VersionBadge } from './VersionBadge';

export function VersionsCard(props: {
  versions: Version[];
  current: Version | null;
}) {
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
                  <VersionBadge
                    version={v}
                    isCurrent={v.id === props.current?.id}
                  />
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
