/**
 * What: runs before every API test file (vitest setupFiles). Reads .env
 *   (JWT_SECRET, OLLAMA_URL, …) and then points DATABASE_URL and UPLOAD_DIR
 *   at the test database and folder that test/global-setup.ts prepared.
 */
import { loadDotEnv, switchToTestEnv } from './test-env.js';

loadDotEnv();
switchToTestEnv();
