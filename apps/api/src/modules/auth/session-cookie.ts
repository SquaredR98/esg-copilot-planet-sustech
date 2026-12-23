/**
 * What: the login cookie. The browser keeps the login token in a cookie
 *   that page scripts cannot read (HttpOnly), that is sent only to this
 *   site's /api, and never with a request another site starts
 *   (SameSite=Strict). API clients (curl, k6, Swagger) can still send
 *   "Authorization: Bearer <token>" instead.
 * Called by: auth.controller.ts (set on login, clear on logout),
 *   middleware/authenticate.ts and rate-limit.ts (requestToken).
 *
 * Example:
 *   after login the reply has
 *     Set-Cookie: esg_session=eyJhbGciOi…; Max-Age=3600; Path=/api;
 *       HttpOnly; SameSite=Strict          (+ Secure when served on https)
 *   tokenFromCookie('theme=dark; esg_session=eyJhbGciOi…') -> 'eyJhbGciOi…'
 *   tokenFromCookie(undefined) -> ''
 */
import type { CookieOptions, Request, Response } from 'express';

export const SESSION_COOKIE = 'esg_session';
const ONE_HOUR_MS = 60 * 60 * 1000; // same lifetime as the token itself

const options = (req: Request): CookieOptions => ({
  httpOnly: true,
  sameSite: 'strict',
  secure: req.secure, // https in production; plain http on this PC
  path: '/api',
});

export function setSessionCookie(req: Request, res: Response, token: string) {
  res.cookie(SESSION_COOKIE, token, { ...options(req), maxAge: ONE_HOUR_MS });
}

export function clearSessionCookie(req: Request, res: Response) {
  res.clearCookie(SESSION_COOKIE, options(req));
}

/** The caller's token: the Bearer header first, else the cookie; or ''. */
export function requestToken(req: Request): string {
  const header = req.headers.authorization ?? '';
  return header.startsWith('Bearer ')
    ? header.slice(7)
    : tokenFromCookie(req.headers.cookie);
}

/** The token from a Cookie header, or '' when there is none. */
export function tokenFromCookie(header: string | undefined): string {
  for (const part of (header ?? '').split(';')) {
    const [name, ...value] = part.trim().split('=');
    if (name === SESSION_COOKIE) return decodeURIComponent(value.join('='));
  }
  return '';
}
