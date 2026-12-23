/**
 * What: the URLs of the models module and what runs on each, in order.
 * Called by: app.express.ts, mounted at /api.
 * Calls: middleware, then models.controller.ts.
 *
 *   GET  /api/models              authenticate -> list (any role)
 *   POST /api/models/:id/publish  admin -> validateBody(PublishRequest)
 *                                 -> publish
 *
 * `admin` = authenticate (else 401) then requireAdmin (else 403).
 */
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { requireAdmin } from '../../middleware/require-admin.js';
import { validateBody } from '../../middleware/validate-body.js';
import * as c from './models.controller.js';
import { PublishRequest } from './models.schemas.js';

const admin = [authenticate, requireAdmin];

export function modelsRouter(): Router {
  const r = Router();
  r.get('/models', authenticate, c.list);
  r.post('/models/:id/publish', admin, validateBody(PublishRequest), c.publish);
  return r;
}
