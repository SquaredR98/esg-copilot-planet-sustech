/**
 * What: HTTP in/out for the chat page. No rules here.
 * Called by: chat.routes.ts.
 * Calls: ask.service.ts, feedback.service.ts.
 *
 * Examples:
 *   POST /api/conversations {}             -> { conversationId, modelVersion }
 *   POST /api/conversations/:id/messages { question }
 *        -> { status, answer, sources, removedStatements, … }
 *   POST /api/messages/:id/feedback { rating: 1 } -> { ok: true }
 */
import type { Request, Response } from 'express';
import type { z } from 'zod';
import { principalOf } from '../../common/principal.js';
import { ask as askQuestion, startConversation } from './ask.service.js';
import type {
  AskRequest,
  FeedbackRequest,
  StartConversationBody,
} from './chat.schemas.js';
import { giveFeedback } from './feedback.service.js';

export async function start(req: Request, res: Response): Promise<void> {
  const body = req.body as z.infer<typeof StartConversationBody>;
  res.json(await startConversation(principalOf(req), body.modelVersion));
}

export async function ask(req: Request, res: Response): Promise<void> {
  const body = req.body as z.infer<typeof AskRequest>;
  const id = String(req.params.id);
  res.json(await askQuestion(principalOf(req), id, body, String(req.id)));
}

export async function feedback(req: Request, res: Response): Promise<void> {
  const body = req.body as z.infer<typeof FeedbackRequest>;
  const id = String(req.params.id);
  res.json(await giveFeedback(principalOf(req), id, body));
}
