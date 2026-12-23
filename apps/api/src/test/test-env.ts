/**
 * What: where the API tests keep their data, so a test run never touches
 *   the demo data people look at in the app.
 * Called by: test/load-env.ts (every test file) and test/global-setup.ts.
 *
 * Example (.env DATABASE_URL=postgres://esg:esg@localhost:5434/esg):
 *   testDatabaseUrl() -> 'postgres://esg:esg@localhost:5434/esg_test'
 *   TEST_UPLOAD_DIR   -> '<repo>/artifacts/test-uploads'
 * Same Postgres server, another database: nothing extra to install.
 */
import { fileURLToPath } from 'node:url';

export const TEST_UPLOAD_DIR = fileURLToPath(
  new URL('../../../../artifacts/test-uploads', import.meta.url),
);

/** The real DATABASE_URL with the database name changed to esg_test. */
export function testDatabaseUrl(): string {
  const url = new URL(mainDatabaseUrl());
  url.pathname = '/esg_test';
  return url.toString();
}

/** The database named in .env (used only to create / drop esg_test). */
export const mainDatabaseUrl = () =>
  process.env.MAIN_DATABASE_URL ??
  process.env.DATABASE_URL ??
  'postgres://esg:esg@localhost:5434/esg';

/** Point this process at the test database and the test upload folder. */
export function switchToTestEnv() {
  process.env.MAIN_DATABASE_URL = mainDatabaseUrl();
  process.env.DATABASE_URL = testDatabaseUrl();
  process.env.UPLOAD_DIR = TEST_UPLOAD_DIR;
  // each test app gets fresh counters (pg-rate-store.test.ts tests the
  // shared store itself)
  process.env.RATE_LIMIT_STORE = 'memory';
}

/** Loads ../../.env (Node 22 built-in); CI may set the variables instead. */
export function loadDotEnv() {
  try {
    process.loadEnvFile('../../.env');
  } catch {
    // no .env file
  }
}
