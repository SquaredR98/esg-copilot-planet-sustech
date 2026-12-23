/**
 * What: the URLs of the chat module and what runs on each, in order.
 * Called by: app.ts, mounted at /api.
 * Calls: middleware, then chat.controller.ts.
 *
 *   POST /api/conversations                authenticate
 *                                          -> validateBody -> start
 *   POST /api/conversations/:id/messages   authenticate
 *                                          -> validateBody(AskRequest) -> ask
 *   POST /api/conversations/:id/messages/stream   (same, streamed)
 *                                          authenticate
 *                                          -> validateBody -> askStream
 *   POST /api/messages/:id/feedback        authenticate
 *                                          -> validateBody -> feedback
 *
 * Any signed-in role may chat. What each person can find is limited in the
 * search (their organisation + shared library, their access groups).
 */
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validateBody } from '../../middleware/validate-body.js';
import * as c from './chat.controller.js';
import {
  AskRequest,
  FeedbackRequest,
  StartConversationBody,
} from './chat.schemas.js';

export function chatRouter(): Router {
  const r = Router();
  r.post(
    '/conversations',
    authenticate,
    validateBody(StartConversationBody),
    c.start,
  );
  r.post(
    '/conversations/:id/messages',
    authenticate,
    validateBody(AskRequest),
    c.ask,
  );
  r.post(
    '/conversations/:id/messages/stream',
    authenticate,
    validateBody(AskRequest),
    c.askStream,
  );
  r.post(
    '/messages/:id/feedback',
    authenticate,
    validateBody(FeedbackRequest),
    c.feedback,
  );
  return r;
}
