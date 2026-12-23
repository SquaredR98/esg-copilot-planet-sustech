/**
 * What: the URLs of the evaluation module and what runs on each, in order.
 * Called by: app.ts, mounted at /api.
 * Calls: middleware, then evaluation.controller.ts.
 *
 *   POST /api/models/:id/test-runs  admin -> start (in the background)
 *   GET  /api/models/:id/test-runs  authenticate -> list (scores + answers)
 *
 * `admin` = authenticate (else 401) then requireAdmin (else 403).
 */
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { requireAdmin } from '../../middleware/require-admin.js';
import * as c from './evaluation.controller.js';

export function evaluationRouter(): Router {
  const r = Router();
  r.post('/models/:id/test-runs', authenticate, requireAdmin, c.start);
  r.get('/models/:id/test-runs', authenticate, c.list);
  return r;
}
