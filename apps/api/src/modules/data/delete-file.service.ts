/**
 * What: deleting an uploaded file, and what that does to dataset versions.
 * Called by: files.controller.ts (DELETE /api/files/:fileId).
 * Calls: files.repository.ts, retire-file.repository.ts, createVersion
 *   (shared), audit.
 *
 * Example (dataset at v3 = [f_908e…], delete f_908e…):
 *   deleteFile(admin of org01, 'f_908e9356ce0d')
 *   -> { retiredVersions: [3], created: [4] }
 *   - its passages are deleted: chat can no longer find or cite it
 *   - v3 (and any older version holding it) gets status 'deleted', so no
 *     new training can use it
 *   - v4 = v3's files minus this one: the dataset carries on
 *   - the bytes are removed from disk
 *
 * Only the organisation's own files: the shared library can't be deleted
 * here (findOwnFile -> 404).
 */
import { unlink } from 'node:fs/promises';
import { createVersion, latestVersion } from '@esg/shared/db';
import { HttpError } from '../../common/http-error.js';
import type { Principal } from '../../common/principal.js';
import { recordEvent } from '../audit/index.js';
import { findOwnFile } from './files.repository.js';
import { datasetsHoldingFile, retireFile } from './retire-file.repository.js';

export async function deleteFile(p: Principal, fileId: string) {
  const file = await findOwnFile(fileId, p.customerId);
  if (!file) throw new HttpError(404, 'file not found');

  // Read the latest versions BEFORE retiring: they are what we continue from.
  const holding = await datasetsHoldingFile(file.id, p.customerId);
  const latest = await Promise.all(
    holding.map((h) => latestVersion(h.datasetId)),
  );
  const retiredVersions = await retireFile(file.id, p.customerId);
  await unlink(file.storageUri).catch(() => {}); // already gone is fine

  const created: number[] = [];
  for (const v of latest) {
    if (!v?.fileIds.includes(file.id)) continue;
    const rest = v.fileIds.filter((id) => id !== file.id);
    created.push(
      (await createVersion(v.datasetId, p.customerId, rest)).version,
    );
  }
  await recordEvent({
    customerId: p.customerId,
    userId: p.userId,
    action: 'file.delete',
    target: file.id,
    detail: { fileName: file.fileName, retiredVersions, newVersions: created },
  });
  return { retiredVersions, created };
}
