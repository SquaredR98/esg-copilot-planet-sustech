/**
 * What: step 3 of answering: send the rules + numbered sources + question
 *   to the model, and read its JSON reply.
 * Called by: answer-question.ts.
 * Calls: buildMessages (shared/prompts.ts: the exact prompt, also used to
 *   build training examples), chat (shared/ollama.ts), parseModelReply.
 *
 * Example: (real, qwen2.5:1.5b-instruct, 6 sources)
 *   askModel('How much electricity did both plants use in FY2025-26, and
 *     how much came from solar?', hits, [], 'qwen2.5:1.5b-instruct')
 *   -> { status: 'answered',
 *        answer: 'The total electricity consumed across both plants was
 *          12,480 MWh in FY2025-26, of which 3,120 MWh came from rooftop
 *          solar.',
 *        citations: [{ source: 1, quote: 'Total electricity consumed …' },
 *          { source: 2, quote: <a 900-character block of GRI text> }, …] }
 *   Note the citations: a small model pads them. Steps 4–5 decide what is
 *   really shown; these are only hints.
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

/** 'unavailable' = Ollama down; null = the reply wasn't valid JSON. */
export async function askModel(
  question: string,
  hits: Hit[],
  history: ChatMsg[],
  modelName: string,
): Promise<ModelReply | null | 'unavailable'> {
  const messages = buildMessages(question, hits.map(toPromptPassage), history);
  try {
    const raw = await chat(messages, modelName, { schema: MODEL_REPLY_SCHEMA });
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
  return chatStream(messages, modelName, { schema: MODEL_REPLY_SCHEMA });
}
