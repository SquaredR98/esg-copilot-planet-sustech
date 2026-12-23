/**
 * What: HTTP in/out for files: upload, delete, view, library.
 * Called by: data.routes.ts.
 * Calls: upload.service.ts, delete-file.service.ts, files.service.ts.
 *
 * Examples:
 *   POST   /api/datasets/ds_61d7…/files  (form: file, accessGroup)
 *          -> 200 { fileId, duplicate: false, jobId, version: 3 }
 *   DELETE /api/files/f_908e…            -> 200 { retiredVersions: [3],
 *                                                 created: [4] }
 *   GET    /api/files/f_908e…/view?page=1 -> the file's bytes, shown inline
 *   GET    /api/library                  -> 200 [{ fileName, passages }]
 */
import { createReadStream } from 'node:fs';
import path from 'node:path';
import type { Request, Response } from 'express';
import { HttpError } from '../../common/http-error.js';
import { parseQuery } from '../../common/parse-query.js';
import { principalOf } from '../../common/principal.js';
import { UploadFields, ViewQuery } from './data.schemas.js';
import { deleteFile } from './delete-file.service.js';
import { findFileToView, listLibrary } from './files.service.js';
import { uploadFile } from './upload.service.js';

export async function upload(req: Request, res: Response): Promise<void> {
  const p = principalOf(req);
  if (!req.file) throw new HttpError(400, 'no file');
  const fields = UploadFields.safeParse(req.body ?? {});
  if (!fields.success) throw new HttpError(400, 'invalid access group');
  const reply = await uploadFile(p, {
    datasetId: String(req.params.datasetId),
    fileName: path.basename(req.file.originalname), // never a path
    mimeType: req.file.mimetype,
    bytes: req.file.buffer,
    accessGroup: fields.data.accessGroup,
  });
  res.json(reply);
}

export async function remove(req: Request, res: Response): Promise<void> {
  const p = principalOf(req);
  res.json(await deleteFile(p, String(req.params.fileId)));
}

/** ?page / ?sheet / ?row are for the web viewer; checked, not used here. */
export async function view(req: Request, res: Response): Promise<void> {
  parseQuery(ViewQuery, req);
  const file = await findFileToView(
    principalOf(req),
    String(req.params.fileId),
  );
  res.setHeader(
    'Content-Disposition',
    `inline; filename="${encodeURIComponent(file.fileName)}"`,
  );
  res.type(file.mimeType || 'application/octet-stream');
  createReadStream(file.storageUri)
    .on('error', () => res.status(404).end())
    .pipe(res);
}

export async function library(_req: Request, res: Response): Promise<void> {
  res.json(await listLibrary());
}
