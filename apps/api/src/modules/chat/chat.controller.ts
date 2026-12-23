/**
 * What: HTTP in/out for the chat page. No rules here.
 * Called by: chat.routes.ts.
 * Calls: ask.service.ts, feedback.service.ts.
 *
 * Examples:
 *   POST /api/conversations {}             -> { conversationId, modelVersion }
 *   POST /api/conversations/:id/messages { question }
 *        -> { status, answer, sources, removedStatements, … }
 *   POST /api/conversations/:id/messages/stream { question }
 *        -> text/event-stream: event: sentence (each checked sentence),
 *           then event: done (the same reply as above, saved)
 *   POST /api/messages/:id/feedback { rating: 1 } -> { ok: true }
 */
import type { Request, Response } from 'express';
import type { z } from 'zod';
import { principalOf } from '../../common/principal.js';
import type { StreamEvent } from './answer/stream-answer.js';
import {
  ask as askQuestion,
  askStream as streamQuestion,
  startConversation,
} from './ask.service.js';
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

const SSE_HEADERS = {
  'Content-Type': 'text/event-stream',
  'Cache-Control': 'no-cache',
  Connection: 'keep-alive',
};

/** One server-sent event: "event: <type>\ndata: <json>\n\n". */
function sse(type: string, data: unknown): string {
  return `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function askStream(req: Request, res: Response): Promise<void> {
  const body = req.body as z.infer<typeof AskRequest>;
  const id = String(req.params.id);
  const events = streamQuestion(principalOf(req), id, body, String(req.id));
  let next = await events.next(); // a 404 is thrown here: a normal JSON error
  res.writeHead(200, SSE_HEADERS);
  try {
    for (; !next.done; next = await events.next())
      res.write(sse(next.value.type, next.value satisfies StreamEvent));
  } catch (err) {
    req.log.error({ err }, 'stream failed'); // too late for a 500 status
    res.write(sse('error', { error: 'Internal error', requestId: req.id }));
  }
  res.end();
}

export async function feedback(req: Request, res: Response): Promise<void> {
  const body = req.body as z.infer<typeof FeedbackRequest>;
  const id = String(req.params.id);
  res.json(await giveFeedback(principalOf(req), id, body));
}
