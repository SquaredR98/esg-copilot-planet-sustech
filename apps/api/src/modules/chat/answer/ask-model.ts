/**
 * What: step 3 of answering: send the rules + numbered sources + question
 *   to the model, and read its JSON reply.
 * Called by: answer-question.ts.
 * Calls: buildMessages (shared/prompts.ts: the exact prompt, also used to
 *   build training examples), chat (shared/ollama.ts), parseModelReply.
 *
 * Example: (real, 23 Dec 2026, qwen2.5:1.5b-instruct, org01 analyst)
 *   askModel('By when must monthly ESG data be entered?', hits, [],
 *     'qwen2.5:1.5b-instruct')                              (477 ms)
 *   -> { status: 'answered',
 *        answer: 'Monthly ESG data must be entered by the 7th working day
 *          of the following month.',
 *        citations: [{ source: 1, quote: <113 characters of the SOP> }] }
 *   'Explain the onboarding steps for a new facility' -> answered with 4
 *   citations (the schema's maximum) of 156-211 characters (limit 300).
 *   Steps 4-5 decide what is really shown; citations are only hints.
 *
 * The reply is forced into JSON by MODEL_REPLY_SCHEMA (Ollama structured
 * output), so it is always { status, answer, citations } or unreadable.
 */
import {
  buildMessages,
  chat,
  type ChatMsg,
  chatStream,
  LLMUnavailable,
  MODEL_REPLY_SCHEMA,
  type ModelReply,
  parseModelReply,
} from '@esg/shared';
import { type Hit, toPromptPassage } from '@esg/shared/db';

// Room for the answer + 4 short citations. 512 was too little (23 Dec):
// replies were cut off mid-JSON and read as "not found".
const MAX_REPLY_TOKENS = 1024;

/** 'unavailable' = Ollama down; null = the reply wasn't valid JSON. */
export async function askModel(
  question: string,
  hits: Hit[],
  history: ChatMsg[],
  modelName: string,
): Promise<ModelReply | null | 'unavailable'> {
  const messages = buildMessages(question, hits.map(toPromptPassage), history);
  try {
    const raw = await chat(messages, modelName, {
      schema: MODEL_REPLY_SCHEMA,
      maxTokens: MAX_REPLY_TOKENS,
    });
    return parseModelReply(raw.trim());
  } catch (e) {
    if (e instanceof LLMUnavailable) return 'unavailable';
    throw e;
  }
}

/** The same prompt as askModel, but the reply arrives piece by piece. */
export function streamModel(
  question: string,
  hits: Hit[],
  history: ChatMsg[],
  modelName: string,
): AsyncGenerator<string> {
  const messages = buildMessages(question, hits.map(toPromptPassage), history);
  return chatStream(messages, modelName, {
    schema: MODEL_REPLY_SCHEMA,
    maxTokens: MAX_REPLY_TOKENS,
  });
}
