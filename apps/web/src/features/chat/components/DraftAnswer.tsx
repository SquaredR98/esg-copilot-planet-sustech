/**
 * What: the answer while it is still arriving: the sentences that have
 *   already passed the source check, or "Searching…" before the first.
 *   Replaced by the full AnswerCard (sources, feedback) when it is done.
 * Used by: ChatThread.
 *
 * Example: ['The Facility Data Owner collects evidence and enters monthly
 *   data in the ESG platform.'] -> that sentence, then "Checking…"
 */
import { Card, CardContent } from '@/components/ui/card';

export function DraftAnswer({ sentences }: { sentences: string[] }) {
  if (sentences.length === 0)
    return (
      <p className="text-sm text-muted-foreground">
        Searching sources and writing an answer…
      </p>
    );
  return (
    <Card>
      <CardContent className="space-y-2">
        <p className="whitespace-pre-wrap">{sentences.join(' ')}</p>
        <p className="text-xs text-muted-foreground">
          Each sentence is shown once a source backs it. Checking the rest…
        </p>
      </CardContent>
    </Card>
  );
}
