/**
 * What: the URLs of the training module and what runs on each, in order.
 * Called by: app.express.ts, mounted at /api.
 * Calls: middleware, then training.controller.ts.
 *
 *   GET  /api/training-estimate          admin -> estimate
 *   GET  /api/training-jobs              admin -> list
 *   POST /api/training-jobs              admin
 *                                        -> validateBody(StartTrainingRequest)
 *                                        -> start
 *   GET  /api/training-jobs/:id          authenticate -> get (any role may
 *                                        watch progress)
 *   POST /api/training-jobs/:id/cancel   admin -> cancel
 *
 * `admin` = authenticate (else 401) then requireAdmin (else 403).
 */
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { requireAdmin } from '../../middleware/require-admin.js';
import { validateBody } from '../../middleware/validate-body.js';
import * as c from './training.controller.js';
import { StartTrainingRequest } from './training.schemas.js';

const admin = [authenticate, requireAdmin];

export function trainingRouter(): Router {
  const r = Router();
  r.get('/training-estimate', admin, c.estimate);
  r.get('/training-jobs', admin, c.list);
  r.post('/training-jobs', admin, validateBody(StartTrainingRequest), c.start);
  r.get('/training-jobs/:id', authenticate, c.get);
  r.post('/training-jobs/:id/cancel', admin, c.cancel);
  return r;
}
