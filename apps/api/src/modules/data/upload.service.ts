/**
 * What: the upload rules. A file in = a new dataset version + a job for the
 *   worker to read it (apps/worker/src/ingest: parse, mask, chunk, embed).
 * Called by: files.controller.ts (POST /api/datasets/:datasetId/files).
 * Calls: datasets.service (404 check), file-type.ts, store-upload.ts,
 *   files.repository.ts, createVersion (shared), audit, job queue.
 *
 * Example (first upload of org01-energy-note.md into v2):
 *   uploadFile({ datasetId: 'ds_61d7…', fileName: 'org01-energy-note.md',
 *     bytes, mimeType: 'text/markdown', accessGroup: 'all_staff', … })
 *   -> { fileId: 'f_908e9356ce0d', duplicate: false,
 *        jobId: '3729c407-…', version: 3 }
 *   Same bytes again -> { fileId: 'f_908e9356ce0d', duplicate: true,
 *        jobId: null }   (nothing new: no file, no version, no job)
 *
 * The file starts as status 'processing'; the worker sets 'ready' or
 * 'failed' and fills in its summary (pages, passages, masked counts).
 */
import { QUEUES } from '@esg/shared';
import { createVersion, latestVersion } from '@esg/shared/db';
import { queue } from '../../common/job-queue.js';
import type { Principal } from '../../common/principal.js';
import { recordEvent } from '../audit/index.js';
import { requireDataset } from './datasets.service.js';
import { checkFileType } from './file-type.js';
import * as files from './files.repository.js';
import { sha256Of, storeUpload } from './store-upload.js';

export interface UploadInput {
  datasetId: string;
  fileName: string;
  mimeType: string;
  bytes: Buffer;
  accessGroup: string;
}

export async function uploadFile(p: Principal, input: UploadInput) {
  const ds = await requireDataset(input.datasetId, p.customerId);
  const ext = checkFileType(input.fileName, input.bytes); // else 415
  // TODO: virus scan hook (e.g. ClamAV) before the file becomes visible
  const sha256 = sha256Of(input.bytes);
  const existing = await files.findFileBySha(p.customerId, sha256);
  if (existing && !existing.deleted)
    return { fileId: existing.id, duplicate: true, jobId: null };

  const storageUri = await storeUpload(p.customerId, sha256, ext, input.bytes);
  const values: files.NewFile = {
    customerId: p.customerId,
    fileName: input.fileName,
    sha256,
    mimeType: input.mimeType,
    storageUri,
    accessGroup: input.accessGroup,
    uploadedBy: p.userId,
    deleted: false,
    status: 'processing',
    summary: {},
  };
  // Deleted earlier and uploaded again: the same row comes back.
  const file = existing
    ? await files.reviveFile(existing.id, values)
    : await files.insertFile(values);
  const version = await addToNewVersion(ds.id, p.customerId, file.id);
  await recordEvent({
    customerId: p.customerId,
    userId: p.userId,
    action: 'file.upload',
    target: file.id,
    detail: { fileName: input.fileName, sha256, version },
  });
  const jobId = await queueIngest(file.id, ds.id);
  return { fileId: file.id, duplicate: false, jobId, version };
}

/** Every upload = a new version: the previous files + this one. */
async function addToNewVersion(
  datasetId: string,
  customerId: string,
  fileId: string,
) {
  const prev = await latestVersion(datasetId);
  const fileIds = [...(prev?.fileIds ?? []), fileId];
  return (await createVersion(datasetId, customerId, fileIds)).version;
}

/** singletonKey: two clicks never queue the same file twice. */
async function queueIngest(fileId: string, datasetId: string) {
  const boss = await queue();
  return boss.send(
    QUEUES.ingest,
    { fileId, datasetId },
    { singletonKey: `ingest:${fileId}` },
  );
}
