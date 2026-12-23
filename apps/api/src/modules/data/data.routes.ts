/**
 * What: the URLs of the data module and what runs on each, in order.
 * Called by: app.express.ts, mounted at /api.
 * Calls: middleware, then the controllers.
 *
 *   GET    /api/datasets                 admin -> list
 *   POST   /api/datasets                 admin -> validateBody -> create
 *   GET    /api/datasets/:id             admin -> detail
 *   POST   /api/datasets/:datasetId/files
 *                                        admin -> uploadOneFile
 *                                        (multer, size limit) -> upload
 *   DELETE /api/files/:fileId            admin -> remove
 *   GET    /api/files/:fileId/view       authenticate -> view  (any role:
 *                                        chat sources link here)
 *   GET    /api/library                  authenticate -> library
 *
 * `admin` = authenticate (valid token, else 401) then requireAdmin (else 403).
 */
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { requireAdmin } from '../../middleware/require-admin.js';
import { validateBody } from '../../middleware/validate-body.js';
import { CreateDatasetBody } from './data.schemas.js';
import * as datasets from './datasets.controller.js';
import * as files from './files.controller.js';
import { uploadOneFile } from './upload.middleware.js';

/** Signed in AND an admin. */
const admin = [authenticate, requireAdmin];

export function dataRouter(): Router {
  const r = Router();
  r.get('/datasets', admin, datasets.list);
  r.post('/datasets', admin, validateBody(CreateDatasetBody), datasets.create);
  r.get('/datasets/:id', admin, datasets.detail);
  r.post('/datasets/:datasetId/files', admin, uploadOneFile(), files.upload);
  r.delete('/files/:fileId', admin, files.remove);
  r.get('/files/:fileId/view', authenticate, files.view);
  r.get('/library', authenticate, files.library);
  return r;
}
