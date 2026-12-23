/**
 * What: the middle of an example card: for a qa example the answer and its
 *   quoted source; for the others, the reply the model must give.
 * Used by: ExampleItem.
 * Uses: SourceNo.
 *
 * Example (real, ex_b65cdd60087f):
 *   Total electricity consumed across both plants in FY2025-26 was
 *   12,480 MWh. [1]
 *   [1] org01-energy-note.md, page 1
 *       "Total electricity consumed across both plants was 12,480 MWh in
 *        FY2025-26"
 * A refuse example shows "Expected reply: must decline".
 */
import { cn } from '@/lib/utils';
import { expectedReply } from '../examples.labels';
import type { Example } from '../examples.types';
import { SourceNo } from './SourceNo';

export function ExampleBody({ e }: { e: Example }) {
  if (e.kind !== 'qa')
    return (
      <p className="text-sm text-muted-foreground">
        Expected reply: {expectedReply(e.kind)}
      </p>
    );
  return (
    <>
      <p className="text-sm">
        {e.answer} <SourceNo n={e.sourceNo} />
      </p>
      <div
        className={cn(
          'rounded-md border-l-4 border-citation bg-citation-muted',
          'p-2 text-sm',
        )}
      >
        <SourceNo n={e.sourceNo} /> {e.fileName}
        {e.page != null && `, page ${e.page}`}
        <blockquote className="mt-1 text-muted-foreground italic">
          “{e.quote}”
        </blockquote>
      </div>
    </>
  );
}
