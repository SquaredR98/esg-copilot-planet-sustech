/**
 * What: start a conversation, and ask a question in one.
 * Called by: chat.controller.ts.
 * Calls: pick-model.service.ts, answer/answer-question.ts (HOW the answer
 *   is made: read that file), answer/stream-answer.ts, chat.repository.ts.
 *
 * Example:
 *   startConversation(analyst of org01) -> { conversationId: 'c_…',
 *     modelVersion: 'base' }
 *   ask(analyst, 'c_865b…', { question: 'How much electricity …?' },
 *       'req_1a2b3c4d')
 *   -> the ChatAnswer from answerQuestion (see its header) + messageId
 *      'm_…' (what 👍 / 👎 rate), and two message rows saved: the
 *      question (role user) and the answer (role assistant, with the
 *      whole reply + time taken in `trace`)
 *   askStream(same arguments) -> sentence events, then { type: 'done',
 *     answer: <the same reply as ask> } (saved the same way)
 */
import type { ChatAnswer } from '@esg/shared';
import type { z } from 'zod';
import { HttpError } from '../../common/http-error.js';
import type { Principal } from '../../common/principal.js';
import { answerQuestion, type AnswerInput } from './answer/answer-question.js';
import * as chatDb from './chat.repository.js';
import type { AskRequest } from './chat.schemas.js';
import { pickModel } from './pick-model.service.js';
import { streamAnswer, type StreamEvent } from './answer/stream-answer.js';

type Ask = z.infer<typeof AskRequest>;

export async function startConversation(p: Principal, versionId?: string) {
  const { model } = await pickModel(p.customerId, versionId);
  const c = await chatDb.insertConversation(p, model.id);
  return { conversationId: c.id, modelVersion: model.id };
}

export async function ask(
  p: Principal,
  conversationId: string,
  body: Ask,
  requestId: string,
): Promise<ChatAnswer> {
  const t = await openTurn(p, conversationId, body, requestId);
  return closeTurn(p, t, await answerQuestion(t.input));
}

/** ask, streamed: checked sentences as they come, then the saved answer. */
export async function* askStream(
  p: Principal,
  conversationId: string,
  body: Ask,
  requestId: string,
): AsyncGenerator<StreamEvent> {
  const t = await openTurn(p, conversationId, body, requestId);
  for await (const event of streamAnswer(t.input)) {
    if (event.type === 'sentence') yield event;
    else yield { type: 'done', answer: await closeTurn(p, t, event.answer) };
  }
}

/** The caller's conversation (else 404), its model and its history. */
async function openTurn(
  p: Principal,
  conversationId: string,
  body: Ask,
  requestId: string,
) {
  const conv = await chatDb.findOwnConversation(conversationId, p);
  if (!conv) throw new HttpError(404, 'conversation not found');
  const { model, modelName } = await pickModel(
    p.customerId,
    body.modelVersion ?? conv.modelVersionId,
  );
  const input: AnswerInput = {
    principal: p,
    question: body.question,
    history: await chatDb.listHistory(conv.id),
    modelName,
    modelVersion: model.id,
    requestId,
  };
  return { conversationId: conv.id, input, started: Date.now() };
}

type Turn = Awaited<ReturnType<typeof openTurn>>;

/** Save both messages; reply without `found` (admins only) + messageId. */
async function closeTurn(p: Principal, t: Turn, result: ChatAnswer) {
  const ms = Date.now() - t.started;
  const q = t.input.question;
  const messageId = await saveTurn(p, t.conversationId, q, result, ms);
  const { found: _found, ...reply } = result;
  return { ...reply, messageId };
}

async function saveTurn(
  p: Principal,
  conversationId: string,
  question: string,
  result: ChatAnswer,
  ms: number,
) {
  const common = { conversationId, customerId: p.customerId };
  const [, answerId] = await chatDb.insertMessages([
    { ...common, role: 'user', content: question },
    {
      ...common,
      role: 'assistant',
      content: result.answer,
      status: result.status,
      trace: { ...result, ms },
    },
  ]);
  return answerId!; // the assistant message: what feedback rates
}
