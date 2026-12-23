/**
 * What: in an answer's details, what search FOUND (every passage, with
 *   its score) and which of them were SHOWN as sources (with the quote and
 *   whether it was found word for word in the file).
 * Used by: AnswerDetails.
 *
 * Example: Found: ESG_Data_Collection_SOP.pdf p. 3 · 0.6047 …
 *          Shown: [2] ESG_Data_Collection_SOP.pdf p. 3 ✓ "Evidence files
 *          and the change log are kept for 8 years …"
 */
import { placeOf } from '../admin.labels';
import type { AnswerTrace } from '../admin.types';

const H = 'text-sm font-medium';

export function AnswerSources({ trace }: { trace: AnswerTrace }) {
  const found = trace.found ?? [];
  return (
    <>
      <section className="space-y-1">
        <h3 className={H}>Search found ({found.length})</h3>
        {found.length === 0 && (
          <p className="text-sm text-muted-foreground">No search was run.</p>
        )}
        <ul className="space-y-0.5 text-xs">
          {found.map((f, i) => (
            <li key={i} className="flex justify-between gap-2">
              <span className="truncate">
                {f.file} · {placeOf(f)}
              </span>
              <span className="tabular-nums">{f.score}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="space-y-1">
        <h3 className={H}>Sources shown ({trace.sources.length})</h3>
        <ul className="space-y-2 text-xs">
          {trace.sources.map((s) => (
            <li key={s.id}>
              <p className="font-medium">
                [{s.id}] {s.file} · {placeOf(s)}{' '}
                {s.checked ? '✓ quote verified' : '✗ quote not found'}
              </p>
              <p className="text-muted-foreground">“{s.quote}”</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
