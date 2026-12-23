/**
 * What: the URLs of the auth module and what runs on each, in order.
 * Called by: app.ts, mounted at /api/auth.
 * Calls: middleware, then auth.controller.ts.
 *
 *   POST /api/auth/login
 *     1. loginRateLimit   5 tries per minute per IP, then 429
 *     2. validateBody     email + password present and sane, else 400
 *     3. login controller -> 200 { accessToken, user } or 401
 *
 * No `authenticate` here: you can't need a token to get a token.
 */
import { Router } from 'express';
import { loginRateLimit } from '../../middleware/rate-limit.js';
import { validateBody } from '../../middleware/validate-body.js';
import * as authController from './auth.controller.js';
import { LoginBody } from './auth.schemas.js';

export function authRouter(): Router {
  const router = Router();
  router.post(
    '/login',
    loginRateLimit(),
    validateBody(LoginBody),
    authController.login,
  );
  return router;
}
