/**
 * What: HTTP in/out for login and logout. Reads the request, calls the
 *   service, replies.
 * Called by: auth.routes.ts (POST /api/auth/login, POST /api/auth/logout).
 * Calls: auth.service.ts, session-cookie.ts.
 *
 * Example:
 *   POST /api/auth/login  { "email": "admin@org01.test", "password": "…" }
 *   -> 200 { accessToken, user }      (see auth.schemas.ts for the shape)
 *      + Set-Cookie esg_session=<the same token> (HttpOnly): the browser
 *      uses the cookie; API clients may use accessToken as a Bearer token
 *   -> 401 { error: 'Invalid email or password' }  (thrown by the service,
 *      turned into a reply by middleware/error-handler.ts)
 *   POST /api/auth/logout -> 204, cookie cleared
 */
import type { Request, Response } from 'express';
import type { LoginBody } from './auth.schemas.js';
import * as authService from './auth.service.js';
import { clearSessionCookie, setSessionCookie } from './session-cookie.js';

export async function login(req: Request, res: Response): Promise<void> {
  const body = req.body as LoginBody; // already checked by validateBody
  const reply = await authService.login({
    ...body,
    ip: req.ip ?? 'unknown',
    requestId: String(req.id),
  });
  setSessionCookie(req, res, reply.accessToken);
  res.json(reply);
}

export function logout(req: Request, res: Response): void {
  clearSessionCookie(req, res);
  res.status(204).end();
}
