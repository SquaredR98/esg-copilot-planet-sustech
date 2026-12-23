/**
 * What: POST a JSON body and read the reply as server-sent events, as they
 *   arrive. (The browser's EventSource can only GET, so this reads fetch's
 *   body stream itself.)
 * Used by: features/chat/chat.api.ts (askQuestionStream).
 * Calls: lib/api.ts (apiError, when the reply is not a stream: 404, 401 …).
 *
 * Example (real, 23 Dec 2026, org01 analyst):
 *   postEvents('/api/conversations/c_…/messages/stream',
 *     { question: 'Summarise the ESG data collection SOP …' })
 *   -> { event: 'sentence', data: { text: 'The Facility Data Owner
 *          collects evidence and enters monthly data …', sourceNo: 1 } }
 *      { event: 'sentence', data: { text: 'The Site Reviewer checks …' } }
 *      { event: 'done', data: { answer: { status: 'answered', … } } }
 */
import { apiError } from './api';

export interface ServerEvent {
  event: string; // 'sentence' | 'done' | 'error'
  data: unknown; // the parsed JSON of the data: line
}

export async function* postEvents(
  path: string,
  json: unknown,
): AsyncGenerator<ServerEvent> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(json),
  });
  if (!res.ok) throw apiError(res, path, await res.json().catch(() => null));
  yield* readEvents(res.body!);
}

/** Bytes -> events. An event is a block of lines ending in a blank line. */
export async function* readEvents(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<ServerEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    buf += decoder.decode(value, { stream: true }); // é may span 2 chunks
    const blocks = buf.split('\n\n');
    buf = blocks.pop() ?? ''; // the last block may still be arriving
    for (const b of blocks) if (b.trim()) yield parseBlock(b);
  }
}

/** 'event: done\ndata: {"a":1}' -> { event: 'done', data: { a: 1 } } */
function parseBlock(block: string): ServerEvent {
  const lines = block.split('\n');
  const field = (name: string) =>
    lines.find((l) => l.startsWith(`${name}: `))?.slice(name.length + 2);
  return { event: field('event') ?? '', data: JSON.parse(field('data') ?? '') };
}
