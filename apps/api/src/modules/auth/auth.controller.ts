/**
 * What: HTTP in/out for login. Reads the request, calls the service, replies.
 * Called by: auth.routes.ts (POST /api/auth/login).
 * Calls: auth.service.ts.
 *
 * Example:
 *   POST /api/auth/login  { "email": "admin@org01.test", "password": "…" }
 *   -> 200 { accessToken, user }      (see auth.schemas.ts for the shape)
 *   -> 401 { error: 'Invalid email or password' }  (thrown by the service,
 *      turned into a reply by middleware/error-handler.ts)
 */
import type { Request, Response } from 'express';
import type { LoginBody } from './auth.schemas.js';
import * as authService from './auth.service.js';

export async function login(req: Request, res: Response): Promise<void> {
  const body = req.body as LoginBody; // already checked by validateBody
  const reply = await authService.login({
    ...body,
    ip: req.ip ?? 'unknown',
    requestId: String(req.id),
  });
  res.json(reply);
}
