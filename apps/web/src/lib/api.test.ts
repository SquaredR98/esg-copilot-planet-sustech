/**
 * What: the fetch wrapper. No token handling in page code (the session
 *   cookie is the browser's job), the server's error text in ApiError,
 *   and a 401 anywhere but login signs the user out.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, SESSION_EXPIRED } from './api';

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;
let expired: number;

beforeEach(() => {
  fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', fetchMock);
  const win = new EventTarget();
  expired = 0;
  win.addEventListener(SESSION_EXPIRED, () => expired++);
  vi.stubGlobal('window', win);
});
afterEach(() => vi.unstubAllGlobals());

describe('api', () => {
  it('sends JSON and never adds an Authorization header', async () => {
    fetchMock.mockResolvedValue(reply(200, { ok: true }));
    const r = await api('/api/x', { method: 'POST', json: { a: 1 } });
    expect(r).toEqual({ ok: true });
    const [path, init] = fetchMock.mock.calls[0]!;
    const headers = init!.headers as Headers;
    expect(path).toBe('/api/x');
    expect(init!.body).toBe('{"a":1}');
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(headers.has('Authorization')).toBe(false);
  });

  it('throws ApiError with the server message', async () => {
    fetchMock.mockResolvedValue(reply(409, { error: 'quality_gate_failed' }));
    const call = api('/api/models/v1/publish');
    const e = (await call.catch((x) => x)) as ApiError;
    expect(e).toBeInstanceOf(ApiError);
    expect([e.status, e.message]).toEqual([409, 'quality_gate_failed']);
    expect(expired).toBe(0);
  });

  it('401 on a normal call -> session expired event', async () => {
    fetchMock.mockResolvedValue(reply(401, { error: 'invalid token' }));
    await api('/api/models').catch(() => undefined);
    expect(expired).toBe(1);
  });

  it('401 on login (wrong password) -> no session event', async () => {
    fetchMock.mockResolvedValue(reply(401, { error: 'Invalid' }));
    await api('/api/auth/login', { method: 'POST' }).catch(() => undefined);
    expect(expired).toBe(0);
  });
});
