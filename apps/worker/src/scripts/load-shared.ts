/**
 * Load the public ESG documents in data/public into the SHARED source library
 * (customer "shared", access group "public": every customer can read them).
 *
 *   pnpm --filter @esg/worker load-shared
 */
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { and, eq } from 'drizzle-orm';
import { env } from '@esg/shared';
import { db, sourceFile } from '@esg/shared/db';
import { ingestFile } from '../ingest/ingest.js';

const DIR = path.resolve(import.meta.dirname, '../../../../data/public');
const MIME: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.csv': 'text/csv',
  '.docx':
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

const shared = env().SHARED_CUSTOMER_ID;
for (const name of await readdir(DIR)) {
  const ext = path.extname(name).toLowerCase();
  if (!MIME[ext]) continue;
  const full = path.join(DIR, name);
  const sha256 = createHash('sha256')
    .update(await readFile(full))
    .digest('hex');
  const [exists] = await db()
    .select()
    .from(sourceFile)
    .where(
      and(eq(sourceFile.customerId, shared), eq(sourceFile.sha256, sha256)),
    );
  if (exists) {
    console.log(`skip (already loaded) ${name}`);
    continue;
  }

  const [f] = await db()
    .insert(sourceFile)
    .values({
      customerId: shared,
      fileName: name,
      sha256,
      mimeType: MIME[ext]!,
      storageUri: full,
      accessGroup: 'public',
    })
    .returning();
  console.log(`ingesting ${name} ...`);
  console.log(await ingestFile(f!.id));
}
process.exit(0);
