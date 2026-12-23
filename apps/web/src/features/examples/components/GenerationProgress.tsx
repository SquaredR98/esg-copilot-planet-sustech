/**
 * What: how the last generation went: a progress bar while running, a
 *   summary when done, the error when failed.
 * Used by: GenerateCard.
 *
 * Example (org01 v3, real): state 'done' -> "Last run: kept 39 of 41
 *   tried. Dropped: 1 no usable fact, 1 answer also in another file."
 */
import { Progress } from '@/components/ui/progress';
import { isGenerating } from '../example-counts';
import { describeDropped } from '../examples.labels';
import type { Generation } from '../examples.types';

export function GenerationProgress({ g }: { g: Generation | null }) {
  if (!g) return null;
  if (isGenerating(g))
    return (
      <div className="space-y-1">
        <Progress value={Math.min(100, (g.done / g.total) * 100)} />
        <p className="text-xs text-muted-foreground tabular-nums">
          Tried {g.done}, kept {g.kept} of {g.total}
        </p>
      </div>
    );
  if (g.state === 'failed')
    return (
      <p className="text-sm text-destructive">
        Generation failed: {g.error ?? 'unknown error'}
      </p>
    );
  const hasDropped = Object.keys(g.dropped).length > 0;
  return (
    <p className="text-sm">
      Last run: kept <b>{g.kept}</b> of {g.done} tried.
      {hasDropped && ` Dropped: ${describeDropped(g.dropped)}.`}
    </p>
  );
}
