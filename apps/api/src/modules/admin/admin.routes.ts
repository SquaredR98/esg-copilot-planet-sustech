/**
 * What: the URLs of the admin module and what runs on each, in order.
 * Called by: app.ts, mounted at /api/admin.
 * Calls: middleware, then admin.controller.ts.
 *
 *   GET /api/admin/overview   authenticate -> requireAdmin -> overview
 *   GET /api/admin/activity   authenticate -> requireAdmin -> activity
 *   GET /api/admin/answers    authenticate -> requireAdmin -> answers
 *
 * Every number is for the caller's own organisation only (customerId from
 * the token).
 */
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { requireAdmin } from '../../middleware/require-admin.js';
import * as c from './admin.controller.js';

export function adminRouter(): Router {
  const r = Router();
  r.use(authenticate, requireAdmin); // every admin URL
  r.get('/overview', c.overview);
  r.get('/activity', c.activity);
  r.get('/answers', c.answers);
  return r;
}
