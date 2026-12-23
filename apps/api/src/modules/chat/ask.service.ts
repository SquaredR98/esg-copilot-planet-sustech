/**
 * What: start a conversation, and ask a question in one.
 * Called by: chat.controller.ts.
 * Calls: pick-model.service.ts, answer/answer-question.ts (HOW the answer
 *   is made: read that file), chat.repository.ts.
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
 */
import type { ChatAnswer } from '@esg/shared';
import type { z } from 'zod';
import { HttpError } from '../../common/http-error.js';
import type { Principal } from '../../common/principal.js';
import { answerQuestion } from './answer/answer-question.js';
import * as chatDb from './chat.repository.js';
import type { AskRequest } from './chat.schemas.js';
import { pickModel } from './pick-model.service.js';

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
  const conv = await chatDb.findOwnConversation(conversationId, p);
  if (!conv) throw new HttpError(404, 'conversation not found');
  const { model, modelName } = await pickModel(
    p.customerId,
    body.modelVersion ?? conv.modelVersionId,
  );
  const history = await chatDb.listHistory(conv.id);
  const started = Date.now();
  const result = await answerQuestion({
    principal: p,
    question: body.question,
    history,
    modelName,
    modelVersion: model.id,
    requestId,
  });
  const ms = Date.now() - started;
  const messageId = await saveTurn(p, conv.id, body.question, result, ms);
  const { found: _found, ...reply } = result; // found: admins only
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
