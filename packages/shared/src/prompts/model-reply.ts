/**
 * What: the one reply format the model must use, as JSON Schema (sent to
 *   Ollama, which then can only produce text that fits it) and as zod (to
 *   check it again in our code).
 * Used by: shared/ollama.ts (schema), the API's chat answer (parse),
 *   shared/examples.ts (training targets in the same shape).
 *
 * Example (real, org01):
 *   {"status":"answered","answer":"… was 12,480 MWh. [1]",
 *    "citations":[{"source":1,"quote":"Total electricity consumed across
 *    both plants was 12,480 MWh in FY2025-26"}]}
 *   parseModelReply('not json') -> null (the caller treats it as not found)
 */
import { z } from 'zod';
import { MAX_QUOTE_CHARS } from '../verify.js';

/**
 * The shape of the model's reply, as JSON Schema. Sent to Ollama as
 * `response_format`: while generating, Ollama only allows text that fits this
 * shape, so the reply always parses.
 */
export const MODEL_REPLY_SCHEMA = {
  type: 'object',
  required: ['status', 'answer', 'citations'],
  properties: {
    status: {
      type: 'string',
      enum: ['answered', 'not_found', 'clarify', 'off_topic'],
    },
    answer: { type: 'string' },
    // Limits found 23 Dec: unlimited, the base model padded citations
    // until the reply hit the token limit, the JSON was cut off and a
    // correct answer became "not found". Ollama enforces both limits.
    citations: {
      type: 'array',
      maxItems: 4,
      items: {
        type: 'object',
        required: ['source', 'quote'],
        properties: {
          source: { type: 'integer' },
          quote: { type: 'string', maxLength: MAX_QUOTE_CHARS },
        },
      },
    },
  },
} as const;

/** The same shape in zod, to check the reply in our own code too. */
export const ModelReply = z.object({
  status: z.enum(['answered', 'not_found', 'clarify', 'off_topic']),
  answer: z.string(),
  citations: z.array(z.object({ source: z.number().int(), quote: z.string() })),
});
export type ModelReply = z.infer<typeof ModelReply>;

/**
 * Raw model text -> checked reply, or null if it isn't JSON of that shape.
 * Never throws: a broken reply is treated as "not found" by the caller.
 */
export function parseModelReply(raw: string): ModelReply | null {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }
  const r = ModelReply.safeParse(json);
  return r.success ? r.data : null;
}
