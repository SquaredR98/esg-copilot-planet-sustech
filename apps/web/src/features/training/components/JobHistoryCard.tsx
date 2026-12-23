/**
 * What: card "All runs": every training job of the organisation, newest
 *   first (up to 50, the API's limit).
 * Used by: TrainingPage (given the list it already loaded).
 *
 * Example row: 12:05 · v11 · Quick · [Finished] · 1 min 2 s · $0.00 ·
 *   model mv_… (or — when it failed / was cancelled)
 */
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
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
import {
  formatDuration,
  formatWhen,
  STATUS_LABEL,
  STATUS_VARIANT,
} from '../training.labels';
import type { JobSummary } from '../training.types';

export function JobHistoryCard({ jobs }: { jobs: JobSummary[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>All runs</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Queued</TableHead>
              <TableHead>Data</TableHead>
              <TableHead>Preset</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Ran</TableHead>
              <TableHead>Cost</TableHead>
              <TableHead>Model</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {jobs.map((j) => (
              <JobRow key={j.id} j={j} />
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function JobRow({ j }: { j: JobSummary }) {
  const ran = formatDuration(j.startedAt, j.finishedAt);
  return (
    <TableRow>
      <TableCell>{formatWhen(j.createdAt)}</TableCell>
      <TableCell>v{j.version}</TableCell>
      <TableCell className="capitalize">{j.preset}</TableCell>
      <TableCell>
        <Badge variant={STATUS_VARIANT[j.status]}>
          {STATUS_LABEL[j.status]}
        </Badge>
      </TableCell>
      <TableCell>{ran}</TableCell>
      <TableCell>${j.costUsd.toFixed(2)}</TableCell>
      <TableCell className="font-mono text-xs">{j.model ?? '—'}</TableCell>
    </TableRow>
  );
}
