/**
 * What: lets a request through only with a valid login token, and puts the
 *   caller on req.principal. The token comes from the Authorization header
 *   (API clients) or else from the HttpOnly session cookie (the browser).
 * Called by: every module's routes file, on routes that need a signed-in user.
 * Calls: verifyToken, tokenFromCookie (modules/auth).
 *
 * Example:
 *   header "Authorization: Bearer eyJhbGciOi…" (valid, < 1 hour old)
 *     -> req.principal = { userId: 'u_3a53…', customerId: 'org01',
 *        role: 'admin', accessGroups: ['all_staff', 'finance'] }
 *   cookie "esg_session=eyJhbGciOi…" (no header) -> the same
 *   no header, wrong signature or expired -> 401 { error: 'invalid token' }
 */
import type { RequestHandler } from 'express';
import { HttpError } from '../common/http-error.js';
import { tokenFromCookie, verifyToken } from '../modules/auth/index.js';

export const authenticate: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ')
    ? header.slice(7)
    : tokenFromCookie(req.headers.cookie);
  const principal = token ? verifyToken(token) : null;
  if (!principal) throw new HttpError(401, 'invalid token');
  req.principal = principal;
  next();
};
