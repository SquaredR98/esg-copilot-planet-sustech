/**
 * What: the list of chat answers: when, who, the question, outcome, model
 *   and time taken. Clicking a row opens its details.
 * Used by: AnswersPage.
 *
 * Example row: 23/12/2026, 14:53 · analyst@org01.test · How long are
 *   evidence files kept? · Answered · org01-esg-v3 · 1.6 s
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
import { formatMs, OUTCOME_LABEL } from '../admin.labels';
import type { AnswerRow } from '../admin.types';

const COLUMNS = ['When', 'User', 'Question', 'Outcome', 'Model', 'Time'];

interface Props {
  answers: AnswerRow[];
  onOpen: (a: AnswerRow) => void;
}

export function AnswersTable({ answers, onOpen }: Props) {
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
        {answers.map((a) => (
          <TableRow
            key={a.id}
            className="cursor-pointer"
            onClick={() => onOpen(a)}
          >
            <TableCell className="whitespace-nowrap tabular-nums">
              {new Date(a.createdAt).toLocaleString()}
            </TableCell>
            <TableCell className="text-xs">{a.userEmail ?? '–'}</TableCell>
            <TableCell className="max-w-sm truncate">
              {a.question ?? '–'}
            </TableCell>
            <TableCell>
              <Badge variant="secondary">
                {OUTCOME_LABEL[a.status ?? ''] ?? a.status ?? '–'}
              </Badge>
            </TableCell>
            <TableCell className="font-mono text-xs">
              {a.trace?.modelVersion ?? '–'}
            </TableCell>
            <TableCell className="tabular-nums">
              {a.trace ? formatMs(a.trace.ms) : '–'}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
