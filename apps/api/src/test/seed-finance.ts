/**
 * What: a Finance-only file + passage for org01 in the TEST database, so
 *   security.test.ts can prove an analyst (all_staff) never sees it and
 *   the finance admin (all_staff + finance) does.
 *   Mirrors the real starter file Finance_Carbon_Budget_Memo.docx.
 * Called by: seed-test-db.ts.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import * as s from '@esg/shared/db';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import * as f from './fixtures.js';
import { TEST_UPLOAD_DIR } from './test-env.js';

type Db = PostgresJsDatabase<typeof s.schema>;
const EMBEDDING = Array.from({ length: 768 }, (_, i) => (i === 1 ? 1 : 0));

export async function seedFinance(db: Db) {
  const storageUri = path.join(TEST_UPLOAD_DIR, 'org01', 'finance-memo.md');
  await mkdir(path.dirname(storageUri), { recursive: true });
  await writeFile(storageUri, `# Finance memo\n\n${f.FINANCE_TEXT}\n`);
  await db.insert(s.sourceFile).values({
    id: f.FINANCE_FILE,
    customerId: 'org01',
    fileName: 'finance-memo.md',
    sha256: 'test-sha-org01-finance',
    mimeType: 'text/markdown',
    storageUri,
    accessGroup: 'finance',
    status: 'ready',
  });
  await db.insert(s.passage).values({
    id: f.FINANCE_PASSAGE,
    fileId: f.FINANCE_FILE,
    customerId: 'org01',
    accessGroup: 'finance',
    text: f.FINANCE_TEXT,
    embedding: EMBEDDING,
  });
}
