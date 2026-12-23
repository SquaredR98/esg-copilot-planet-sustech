/**
 * What: writes uploaded bytes to disk under a server-made name.
 * Called by: upload.service.ts.
 * Calls: node:fs.
 *
 * Example:
 *   storeUpload('org01', 'c2edbcd4…', '.md', bytes)
 *   -> '/…/esg-copilot/artifacts/uploads/org01/c2edbcd4….md'
 *
 * Why the name is the content hash, not the user's file name: a name like
 * "../../etc/passwd" can't escape the folder, and the same bytes are stored
 * once. The user's file name is kept only as metadata in the database.
 */
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { env } from '@esg/shared';

export function sha256Of(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

export async function storeUpload(
  customerId: string,
  sha256: string,
  ext: string,
  bytes: Buffer,
): Promise<string> {
  const dest = path.join(env().UPLOAD_DIR, customerId, `${sha256}${ext}`);
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, bytes);
  return dest;
}
