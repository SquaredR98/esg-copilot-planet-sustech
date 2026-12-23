/**
 * What: shapes of the chat module's requests.
 * Called by: chat.routes.ts.
 *
 * Examples:
 *   POST /api/conversations                 {}  or { "modelVersion": "base" }
 *   POST /api/conversations/c_865b…/messages
 *        { "question": "How much electricity did both plants use?" }
 *   POST /api/messages/m_…/feedback  { "rating": -1, "reason": "wrong year" }
 */
import { z } from 'zod';

export { AskRequest, FeedbackRequest } from '@esg/shared';

export const StartConversationBody = z
  .object({ modelVersion: z.string().max(100).optional() })
  .default({});
