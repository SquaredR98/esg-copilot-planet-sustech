/**
 * Tiny fetch wrapper: parses JSON, throws ApiError with the server's message.
 * The login token is NOT handled here: the API keeps it in an HttpOnly
 * cookie (esg_session), which the browser sends with every same-site /api
 * call and page scripts cannot read.
 */
export class ApiError extends Error {
  status: number;
  body: unknown;
  constructor(status: number, message: string, body?: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

export const SESSION_EXPIRED = 'esg:session-expired';

export async function api<T = unknown>(
  path: string,
  init: RequestInit & { json?: unknown } = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  let body = init.body;
  if (init.json !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(init.json);
  }
  const res = await fetch(path, { ...init, headers, body });
  const data = res.headers.get('content-type')?.includes('json')
    ? await res.json()
    : await res.text();
  if (!res.ok) throw apiError(res, path, data);
  return data as T;
}

/** A failed reply as an ApiError (also used by lib/sse.ts). */
export function apiError(res: Response, path: string, data: unknown) {
  // Token expired or invalid (not a wrong password on the login form):
  // tell the app, which signs out and shows the login page.
  if (res.status === 401 && path !== '/api/auth/login') {
    window.dispatchEvent(new Event(SESSION_EXPIRED));
  }
  const msg =
    typeof data === 'object' && data && 'error' in data
      ? String((data as { error: unknown }).error)
      : res.statusText;
  return new ApiError(res.status, msg, data);
}
