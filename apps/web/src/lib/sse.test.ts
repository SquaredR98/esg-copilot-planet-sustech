/**
 * What: reading server-sent events from a byte stream, the way the network
 *   delivers them: an event split over chunks, a character split over
 *   chunks, and a failed reply that is JSON, not a stream.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { postEvents, readEvents } from './sse';

/** A body that arrives in exactly these byte chunks. */
function bodyOf(chunks: Uint8Array[]) {
  return new ReadableStream<Uint8Array>({
    start(c) {
      chunks.forEach((x) => c.enqueue(x));
      c.close();
    },
  });
}
const bytes = (s: string) => new TextEncoder().encode(s);

async function all(body: ReadableStream<Uint8Array>) {
  const out = [];
  for await (const e of readEvents(body)) out.push(e);
  return out;
}

afterEach(() => vi.unstubAllGlobals());

describe('readEvents', () => {
  it('an event cut in the middle waits for the rest', async () => {
    const text =
      'event: sentence\ndata: {"text":"Pune used 5,670 kL."}\n\n' +
      'event: done\ndata: {"answer":{"status":"answered"}}\n\n';
    const events = await all(
      bodyOf([bytes(text.slice(0, 30)), bytes(text.slice(30))]),
    );
    expect(events).toEqual([
      { event: 'sentence', data: { text: 'Pune used 5,670 kL.' } },
      { event: 'done', data: { answer: { status: 'answered' } } },
    ]);
  });

  it('a character split over two chunks is decoded whole', async () => {
    const b = bytes('event: sentence\ndata: {"text":"café"}\n\n');
    const cut = b.length - 5; // inside the 2 bytes of "é"
    const events = await all(bodyOf([b.slice(0, cut), b.slice(cut)]));
    expect(events[0]?.data).toEqual({ text: 'café' });
  });
});

describe('postEvents', () => {
  it('404 before the stream -> ApiError with the server message', async () => {
    const reply = new Response(
      JSON.stringify({ error: 'conversation not found' }),
      { status: 404, headers: { 'content-type': 'application/json' } },
    );
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(reply));
    vi.stubGlobal('window', new EventTarget());
    const events = postEvents('/api/conversations/c_x/messages/stream', {});
    await expect(events.next()).rejects.toMatchObject({
      status: 404,
      message: 'conversation not found',
    });
  });
});
