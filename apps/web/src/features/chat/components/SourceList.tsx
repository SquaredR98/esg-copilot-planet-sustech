/**
 * What: the numbered sources under an answer: file + page (click opens
 *   the file there), the exact quote, the file's fingerprint.
 * Used by: AnswerCard.
 * Calls: chat.api.ts (openSourceFile).
 *
 * Example (real):
 *   [4] org01-energy-note.md · page 1 ↗
 *       "Diesel used in backup generators was 41,500 litres."
 *       sha256 c2edbcd45169… · quote verified
 */
import { ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { openSourceFile } from '../chat.api';
import { describeLocation } from '../chat.labels';
import type { Source } from '../chat.types';

export function SourceList({ sources }: { sources: Source[] }) {
  if (sources.length === 0) return null;
  return (
    <ol className="space-y-2 border-t pt-3 text-sm">
      {sources.map((s) => (
        <SourceItem key={s.id} s={s} />
      ))}
    </ol>
  );
}

function SourceItem({ s }: { s: Source }) {
  const open = async () => {
    if (!(await openSourceFile(s.openUrl)))
      toast.error('Could not open the file');
  };
  return (
    <li
      className={cn(
        'flex gap-2 rounded-md p-2',
        'border-l-4 border-citation bg-citation-muted',
      )}
    >
      <span className="font-semibold text-citation">[{s.id}]</span>
      <div className="flex-1">
        <button
          type="button"
          onClick={open}
          className="inline-flex items-center gap-1 font-medium hover:underline"
        >
          {s.file} · {describeLocation(s)} <ExternalLink className="size-3" />
        </button>
        <blockquote className="mt-1 border-l-2 pl-2 text-muted-foreground">
          “{s.quote}”
        </blockquote>
        <span className="text-xs text-muted-foreground">
          sha256 {s.fileSha256}… ·{' '}
          {s.checked ? 'quote verified' : 'not verified'}
        </span>
      </div>
    </li>
  );
}
