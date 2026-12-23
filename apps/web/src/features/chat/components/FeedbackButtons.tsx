/**
 * What: 👍 / 👎 under an answer, saved with the answer's message id.
 *   👍 saves at once; 👎 first asks what was wrong (optional), then saves.
 *   After saving, both buttons are disabled.
 * Used by: AnswerCard. Calls: hooks/use-send-feedback.ts.
 *
 * Example: 👎, "wrong year", Send -> POST /api/messages/m_…/feedback
 *   { rating: -1, reason: 'wrong year' } -> "Thanks for the feedback"
 */
import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useSendFeedback } from '../hooks/use-send-feedback';

export function FeedbackButtons({ messageId }: { messageId?: string }) {
  const [askReason, setAskReason] = useState(false);
  const [reason, setReason] = useState('');
  const send = useSendFeedback();
  if (!messageId) return null; // nothing saved to rate
  const done = send.isSuccess || send.isPending;
  const save = (rating: 1 | -1) =>
    send.mutate({ messageId, rating, reason: reason.trim() || undefined });
  return (
    <div className="space-y-2">
      <div className="flex gap-1">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Helpful"
          disabled={done}
          onClick={() => save(1)}
        >
          <ThumbsUp />
        </Button>
        <Button
          variant={askReason ? 'secondary' : 'ghost'}
          size="icon-sm"
          aria-label="Not helpful"
          disabled={done}
          onClick={() => setAskReason(true)}
        >
          <ThumbsDown />
        </Button>
      </div>
      {askReason && !send.isSuccess && (
        <div className="flex max-w-md gap-2">
          <Input
            value={reason}
            maxLength={1000}
            placeholder="What was wrong? (optional)"
            onChange={(e) => setReason(e.target.value)}
          />
          <Button size="sm" disabled={done} onClick={() => save(-1)}>
            Send feedback
          </Button>
        </div>
      )}
    </div>
  );
}
