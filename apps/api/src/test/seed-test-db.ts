/**
 * What: inserts test/fixtures.ts into the (empty) test database.
 * Called by: test/global-setup.ts, once per test run.
 * Calls: the same builders the app uses (buildMessages, buildTarget), so a
 *   fixture example looks exactly like a generated one.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { buildMessages, buildTarget, type ExampleKind } from '@esg/shared';
import * as s from '@esg/shared/db';
import { hashPassword } from '@esg/shared/password';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import * as f from './fixtures.js';
import { seedFinance } from './seed-finance.js';
import { seedPairs } from './seed-pairs.js';
import { TEST_UPLOAD_DIR } from './test-env.js';

type Db = PostgresJsDatabase<typeof s.schema>;
// Any fixed vector will do: tests never rely on search ranking.
const EMBEDDING = Array.from({ length: 768 }, (_, i) => (i === 0 ? 1 : 0));

export async function seedTestDb(db: Db) {
  await seedPeople(db);
  const hit = await seedOrg01Data(db);
  await seedFinance(db);
  await seedPairs(db);
  await seedExamples(db, hit);
  await seedLibraryAndModel(db);
  await seedActivity(db);
}

async function seedPeople(db: Db) {
  await db.insert(s.customer).values([
    { id: 'shared', name: 'Shared ESG corpus' },
    { id: 'org01', name: 'Northwind Components' },
    { id: 'org02', name: 'Org Two' },
  ]);
  const passwordHash = await hashPassword(f.PASSWORD);
  const users = Object.values(f.USERS).map((u) => ({
    ...u,
    accessGroups: [...u.accessGroups],
    passwordHash,
  }));
  await db.insert(s.appUser).values(users);
}

async function seedOrg01Data(db: Db) {
  const storageUri = path.join(TEST_UPLOAD_DIR, 'org01', 'energy-note.md');
  await mkdir(path.dirname(storageUri), { recursive: true });
  await writeFile(storageUri, `# Energy note\n\n${f.NOTE_TEXT}\n`);
  await seedOrg01Dataset(db);
  const [file] = await db
    .insert(s.sourceFile)
    .values({
      id: f.ORG01_FILE,
      customerId: 'org01',
      fileName: 'energy-note.md',
      sha256: 'test-sha-org01-note',
      mimeType: 'text/markdown',
      storageUri,
      status: 'ready',
    })
    .returning();
  const [passage] = await db
    .insert(s.passage)
    .values({
      id: f.ORG01_PASSAGE,
      fileId: f.ORG01_FILE,
      customerId: 'org01',
      text: f.NOTE_TEXT,
      embedding: EMBEDDING,
    })
    .returning();
  return { file: file!, passage: passage!, score: 0 };
}

async function seedOrg01Dataset(db: Db) {
  await db.insert(s.dataset).values({
    id: f.ORG01_DATASET,
    customerId: 'org01',
    name: 'Energy',
  });
  await db.insert(s.datasetVersion).values({
    id: f.ORG01_VERSION,
    datasetId: f.ORG01_DATASET,
    customerId: 'org01',
    version: 1,
    fileIds: [f.ORG01_FILE],
    status: 'ready',
  });
}

async function seedExamples(db: Db, hit: s.Hit) {
  const sources = [s.toPromptPassage(hit)];
  const make = (kind: ExampleKind, n: number, i: number) => {
    const question = `Test question ${kind} ${i + 1}?`;
    const answer = kind === 'qa' ? `Answer ${i + 1}.` : '';
    const quote = kind === 'qa' ? f.NOTE_QUOTE : null;
    const sourceNo = kind === 'qa' ? 1 : null;
    return {
      id: `ex_t_${kind}${String(i + 1).padStart(2, '0')}`,
      datasetVersionId: f.ORG01_VERSION,
      customerId: 'org01',
      kind,
      question,
      answer,
      quote,
      sourceNo,
      status:
        kind === 'qa' && i === 0 ? ('approved' as const) : ('kept' as const),
      split:
        kind === 'qa' && i >= n - f.QA_IN_TEST_SPLIT
          ? ('test' as const)
          : ('train' as const),
      contextIds: [f.ORG01_PASSAGE],
      prompt: buildMessages(question, sources),
      target: buildTarget({ kind, answer, sourceNo, quote }),
    };
  };
  const rows = Object.entries(f.EXAMPLE_COUNTS).flatMap(([kind, n]) =>
    Array.from({ length: n }, (_, i) => make(kind as ExampleKind, n, i)),
  );
  await db.insert(s.trainingExample).values(rows);
}

async function seedLibraryAndModel(db: Db) {
  await db.insert(s.sourceFile).values({
    id: f.LIBRARY_FILE,
    customerId: 'shared',
    fileName: 'BRSR_Core_Format_2023.pdf',
    sha256: 'test-sha-library',
    mimeType: 'application/pdf',
    storageUri: path.join(TEST_UPLOAD_DIR, 'shared', 'missing.pdf'),
    accessGroup: 'public',
    status: 'ready',
  });
  await db.insert(s.modelVersion).values({
    id: 'base',
    customerId: 'shared',
    baseModel: 'qwen2.5:1.5b-instruct',
    status: 'published',
    publishedAt: new Date(),
  });
}

async function seedActivity(db: Db) {
  const login = (u: (typeof f.USERS)[keyof typeof f.USERS]) => ({
    customerId: u.customerId,
    userId: u.id,
    action: 'login',
  });
  const { org01Admin, org01Analyst, org02Admin } = f.USERS;
  await db
    .insert(s.auditLog)
    .values([
      login(org01Admin),
      login(org01Analyst),
      login(org01Admin),
      login(org02Admin),
    ]);
}
