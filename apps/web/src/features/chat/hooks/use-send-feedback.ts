/**
 * What: saves 👍 / 👎 (and the reason for 👎) on one answer.
 * Used by: FeedbackButtons.
 * Calls: chat.api.ts (sendFeedback) -> POST /api/messages/:id/feedback.
 *
 * Example: mutate({ messageId: 'm_…', rating: -1, reason: 'wrong year' })
 *   -> one feedback row; the admin Overview counts it under 👎.
 */
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { sendFeedback } from '../chat.api';

export function useSendFeedback() {
  return useMutation({
    mutationFn: sendFeedback,
    onSuccess: () => toast.success('Thanks for the feedback'),
    onError: (e) => toast.error((e as Error).message),
  });
}
