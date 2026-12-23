/**
 * What: thumbs up / down on an answer (Admin > Overview counts them; bad
 *   ones are candidates for new training examples).
 * Called by: chat.controller.ts.
 * Calls: chat.repository.ts.
 *
 * Example:
 *   giveFeedback(analyst of org01, 'm_…', { rating: -1, reason: 'wrong
 *     year' }) -> { ok: true }
 *   another org's message id -> HttpError 404
 */
import type { z } from 'zod';
import { HttpError } from '../../common/http-error.js';
import type { Principal } from '../../common/principal.js';
import { findOwnMessage, insertFeedback } from './chat.repository.js';
import type { FeedbackRequest } from './chat.schemas.js';

export async function giveFeedback(
  p: Principal,
  messageId: string,
  body: z.infer<typeof FeedbackRequest>,
) {
  const m = await findOwnMessage(messageId, p.customerId);
  if (!m) throw new HttpError(404, 'message not found');
  await insertFeedback({
    messageId: m.id,
    userId: p.userId,
    customerId: p.customerId,
    ...body,
  });
  return { ok: true };
}
