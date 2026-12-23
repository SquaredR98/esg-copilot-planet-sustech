/**
 * What: reads a multipart upload (one file + form fields) into memory, with
 *   a size limit, before the controller runs.
 * Called by: data.routes.ts on POST /api/datasets/:datasetId/files,
 *   examples.routes.ts on POST /api/versions/:versionId/examples/upload.
 * Calls: multer.
 *
 * Example form: file=@org01-energy-note.md, accessGroup=all_staff
 *   -> req.file = { originalname: 'org01-energy-note.md', size: 301,
 *                   mimetype: 'text/markdown', buffer: <301 bytes> }
 *      req.body = { accessGroup: 'all_staff' }
 *   a file over MAX_UPLOAD_MB -> 413 (middleware/error-handler.ts)
 */
import type { RequestHandler } from 'express';
import multer from 'multer';
import { env } from '@esg/shared';

export function uploadOneFile(): RequestHandler {
  return multer({
    storage: multer.memoryStorage(), // checked (type, hash) before saving
    limits: { fileSize: env().MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
  }).single('file');
}
