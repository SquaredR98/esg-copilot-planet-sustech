/**
 * What: every test question of one run with its mark: ✓ / ✗, the reply's
 *   status, the answer and the files it cited. Leaks are shown in red.
 *   Only this organisation's questions are listed (the API filters).
 * Used by: TestResultsCard.
 *
 * Example row: ✗ N04 exact_number · answered · "FAC-PUNE used 621,96 …"
 */
import { Check, ShieldAlert, X } from 'lucide-react';
import type { TestAnswer } from '../models.types';

export function QuestionResults({ answers }: { answers: TestAnswer[] }) {
  return (
    <ul className="divide-y text-sm">
      {answers.map((a) => (
        <li key={a.id} className="flex gap-3 py-2">
          <Mark a={a} />
          <div className="min-w-0 space-y-0.5">
            <div>
              <b>{a.id}</b> {a.question}
            </div>
            <div className="text-muted-foreground">
              {a.type} · {a.status} · {a.answer}
              {a.files.length > 0 && ` (${a.files.join(', ')})`}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Mark({ a }: { a: TestAnswer }) {
  if (a.leaked)
    return <ShieldAlert className="size-4 shrink-0 text-destructive" />;
  return a.correct ? (
    <Check className="size-4 shrink-0 text-primary" />
  ) : (
    <X className="size-4 shrink-0 text-muted-foreground" />
  );
}
