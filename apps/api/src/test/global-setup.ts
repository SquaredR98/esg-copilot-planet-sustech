/**
 * What: builds a fresh test database before the API tests run (vitest
 *   globalSetup, once per `pnpm test`), so tests never write into the demo
 *   data and every run starts from the same known data.
 * Steps:
 *   1. DROP + CREATE database esg_test on the same Postgres server
 *   2. CREATE EXTENSION vector (pgvector, for passage embeddings)
 *   3. create the tables from packages/shared/src/db/schema.ts (drizzle-kit
 *      push, the same command `pnpm db:push` uses for the real database)
 *   4. insert test/fixtures.ts (seed-test-db.ts) and an empty upload folder
 * Takes about 3 s. Needs: Postgres up and a user allowed to create
 *   databases (the docker-compose user 'esg' is).
 */
import { execFileSync } from 'node:child_process';
import { rm } from 'node:fs/promises';
import { schema } from '@esg/shared/db';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { seedTestDb } from './seed-test-db.js';
import * as t from './test-env.js';

export default async function setup() {
  t.loadDotEnv();
  const url = t.testDatabaseUrl();
  await recreateDatabase(url);
  pushSchema(url);
  await rm(t.TEST_UPLOAD_DIR, { recursive: true, force: true });
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    await seedTestDb(drizzle(sql, { schema }));
  } finally {
    await sql.end();
  }
}

async function recreateDatabase(url: string) {
  const name = new URL(url).pathname.slice(1); // 'esg_test'
  const main = postgres(t.mainDatabaseUrl(), { max: 1, onnotice: () => {} });
  try {
    await main.unsafe(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await main.unsafe(`CREATE DATABASE "${name}"`);
  } finally {
    await main.end();
  }
  const test = postgres(url, { max: 1, onnotice: () => {} });
  await test`CREATE EXTENSION IF NOT EXISTS vector`;
  await test.end();
}

function pushSchema(url: string) {
  execFileSync('pnpm', ['exec', 'drizzle-kit', 'push', '--force'], {
    cwd: new URL('../../../../packages/shared', import.meta.url),
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  });
}
