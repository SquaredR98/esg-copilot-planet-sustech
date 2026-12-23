/**
 * What: 👍 / 👎 under an answer; one click, then both are disabled.
 * Used by: AnswerCard.
 *
 * NOT SAVED YET (23 Dec 2026): it only says "Thanks for the feedback".
 * The API has POST /api/messages/:id/feedback, but the answer doesn't
 * carry its message id yet, so there is nothing to send it with.
 */
import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

export function FeedbackButtons() {
  const [rated, setRated] = useState<1 | -1 | null>(null);
  return (
    <div className="flex gap-1">
      {([1, -1] as const).map((r) => (
        <Button
          key={r}
          variant={rated === r ? 'secondary' : 'ghost'}
          size="icon-sm"
          disabled={rated !== null}
          aria-label={r === 1 ? 'Helpful' : 'Not helpful'}
          onClick={() => {
            setRated(r);
            toast.success('Thanks for the feedback');
          }}
        >
          {r === 1 ? <ThumbsUp /> : <ThumbsDown />}
        </Button>
      ))}
    </div>
  );
}
