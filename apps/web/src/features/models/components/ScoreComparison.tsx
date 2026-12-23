/**
 * What: the scores of the chosen model next to the base model's, one row
 *   per score (labels in models.labels.ts), on the same test set.
 * Used by: TestResultsCard.
 *
 * Example row: Correct (all questions) | base 41% | org01-esg-v3 66%
 */
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatScore, SCORE_ROWS } from '../models.labels';

export function ScoreComparison(props: {
  name: string;
  scores: Record<string, number>;
  base?: Record<string, number>;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Score</TableHead>
          <TableHead className="text-right">base</TableHead>
          <TableHead className="text-right">{props.name}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {SCORE_ROWS.map((r) => (
          <TableRow key={r.key}>
            <TableCell>{r.label}</TableCell>
            <TableCell className="text-right tabular-nums">
              {formatScore(props.base?.[r.key], r.count)}
            </TableCell>
            <TableCell className="text-right font-medium tabular-nums">
              {formatScore(props.scores[r.key], r.count)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
