/**
 * What: lets a request through only if the caller is an admin.
 * Called by: routes files, AFTER authenticate: `authenticate, requireAdmin`.
 * Calls: principalOf.
 *
 * Example: analyst@org01.test calls GET /api/admin/overview
 *   -> 403 { error: 'admin only' }   (the web hides the page too, but this is
 *   the real lock: hiding a button is not security)
 */
import type { RequestHandler } from 'express';
import { HttpError } from '../common/http-error.js';
import { principalOf } from '../common/principal.js';

export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (principalOf(req).role !== 'admin') throw new HttpError(403, 'admin only');
  next();
};
