/**
 * Ollama client (GPU PC). Chat uses the OpenAI-compatible /v1 endpoint, so
 * swapping in vLLM for production only changes OLLAMA_URL. Embeddings and model
 * unloading use Ollama's native API. Timeouts + retries with backoff live here.
 */
import { env } from './env.js';
import type { ChatMsg } from './prompts.js';

export class LLMUnavailable extends Error {}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function post(
  path: string,
  body: unknown,
  timeoutMs = 60_000,
): Promise<Response> {
  const res = await fetch(env().OLLAMA_URL + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`${path} -> ${res.status} ${await res.text()}`);
  return res;
}

export async function chat(
  messages: ChatMsg[],
  model: string,
  opts: { maxTokens?: number; retries?: number; schema?: object } = {},
) {
  const { maxTokens = 512, retries = 2, schema } = opts;
  // With a schema, the server may only generate text that fits it
  // (OpenAI-style structured output; works on Ollama and vLLM).
  const responseFormat = schema
    ? { type: 'json_schema', json_schema: { name: 'reply', schema } }
    : undefined;
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await post('/v1/chat/completions', {
        model,
        messages,
        max_tokens: maxTokens,
        temperature: 0.1,
        response_format: responseFormat,
      });
      const json = (await res.json()) as {
        choices: { message: { content: string } }[];
      };
      return json.choices[0]!.message.content;
    } catch (e) {
      if (attempt >= retries) throw new LLMUnavailable(String(e));
      await sleep(500 * 2 ** attempt);
    }
  }
}

/**
 * Streams text deltas (server-sent events from the OpenAI-compatible endpoint).
 * with opts.schema the reply is forced into that JSON, as in chat()
 */
export async function* chatStream(
  messages: ChatMsg[],
  model: string,
  opts: { maxTokens?: number; schema?: object } = {},
): AsyncGenerator<string> {
  const { maxTokens = 512, schema } = opts;
  const responseFormat = schema
    ? { type: 'json_schema', json_schema: { name: 'reply', schema } }
    : undefined;
  let res: Response;
  try {
    res = await post('/v1/chat/completions', {
      model,
      messages,
      max_tokens: maxTokens,
      temperature: 0.1,
      stream: true,
      response_format: responseFormat,
    });
  } catch (e) {
    throw new LLMUnavailable(String(e));
  }
  const decoder = new TextDecoder();
  let buf = '';
  for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
    buf += decoder.decode(chunk, { stream: true });
    const lines = buf.split('\n');
    buf = lines.pop() ?? '';
    for (const line of lines) {
      if (!line.startsWith('data: ') || line === 'data: [DONE]') continue;
      const delta = JSON.parse(line.slice(6)).choices?.[0]?.delta?.content;
      if (delta) yield delta as string;
    }
  }
}

/**
 * nomic-embed-text expects task prefixes: documents vs queries.
 * Throws LLMUnavailable when Ollama can't be reached (as chat() does).
 */
export async function embed(
  texts: string[],
  kind: 'document' | 'query',
): Promise<number[][]> {
  if (texts.length === 0) return [];
  const prefix = kind === 'query' ? 'search_query: ' : 'search_document: ';
  const res = await post(
    '/api/embed',
    { model: env().EMBED_MODEL, input: texts.map((t) => prefix + t) },
    120_000,
  ).catch((e: unknown) => {
    throw new LLMUnavailable(String(e)); // chat falls back to keywords
  });
  return ((await res.json()) as { embeddings: number[][] }).embeddings;
}

/**
 * Free GPU memory: on the 8 GB GPU, Ollama models and a training run can't fit
 * together.
 */
export async function unloadAllModels(): Promise<string[]> {
  const res = await fetch(env().OLLAMA_URL + '/api/ps');
  const { models = [] } = (await res.json()) as {
    models?: { name: string }[];
  };
  for (const m of models)
    await post('/api/generate', { model: m.name, keep_alive: 0 });
  return models.map((m) => m.name);
}
