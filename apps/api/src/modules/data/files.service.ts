/**
 * What: reading files: open one in the viewer, list the shared library.
 * Called by: files.controller.ts.
 * Calls: files.repository.ts.
 *
 * Example:
 *   findFileToView(analyst of org01 [all_staff], 'f_908e…')
 *     -> { fileName: 'org01-energy-note.md', mimeType: 'text/markdown',
 *          storageUri: '/…/uploads/org01/c2ed….md' }
 *   same id, but the file's accessGroup is 'finance' -> HttpError 404
 *   listLibrary() -> [{ fileName: 'BRSR_Annexure_I_Format.pdf', passages: 35,
 *     accessGroup: 'public', … }, … 4 files]
 */
import { HttpError } from '../../common/http-error.js';
import type { Principal } from '../../common/principal.js';
import { findViewableFile, listLibraryFiles } from './files.repository.js';

export async function findFileToView(p: Principal, fileId: string) {
  const file = await findViewableFile(fileId, p.customerId, p.accessGroups);
  if (!file) throw new HttpError(404, 'not found');
  return file;
}

export const listLibrary = listLibraryFiles;
