/**
 * What: the URLs of the examples module and what runs on each, in order.
 * Called by: app.ts, mounted at /api.
 * Calls: middleware, then examples.controller.ts.
 *
 *   POST  /api/versions/:versionId/examples/generate
 *           admin -> validateBody(GenerateExamplesRequest) -> generate
 *   GET   /api/versions/:versionId/examples   admin -> list
 *   POST  /api/versions/:versionId/examples/approve-all  admin -> approve
 *   POST  /api/versions/:versionId/examples/upload
 *           admin -> uploadOneFile (multer) -> upload
 *   PATCH /api/examples/:id   admin -> validateBody(ExamplePatch) -> edit
 *
 * `admin` = authenticate (else 401) then requireAdmin (else 403).
 */
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { requireAdmin } from '../../middleware/require-admin.js';
import { validateBody } from '../../middleware/validate-body.js';
import { uploadOneFile } from '../data/index.js';
import * as c from './examples.controller.js';
import { ExamplePatch, GenerateExamplesRequest } from './examples.schemas.js';

const admin = [authenticate, requireAdmin];
const ofVersion = '/versions/:versionId/examples';

export function examplesRouter(): Router {
  const r = Router();
  r.post(
    `${ofVersion}/generate`,
    admin,
    validateBody(GenerateExamplesRequest),
    c.generate,
  );
  r.get(ofVersion, admin, c.list);
  r.post(`${ofVersion}/approve-all`, admin, c.approve);
  r.post(`${ofVersion}/upload`, admin, uploadOneFile(), c.upload);
  r.patch('/examples/:id', admin, validateBody(ExamplePatch), c.edit);
  return r;
}
