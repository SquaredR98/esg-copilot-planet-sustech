/**
 * What: starts the API on API_HOST:API_PORT (default 127.0.0.1:8000).
 * Run: pnpm dev:api   (the web dev server proxies /api to it)
 * Calls: app.ts (createApp: every middleware and module, in order), and
 *   starts the test worker (modules/evaluation/test-worker.ts).
 */
import { env } from '@esg/shared';
import { createApp } from './app.js';
import { startTestWorker } from './modules/evaluation/index.js';

const { API_HOST, API_PORT } = env();

createApp().listen(API_PORT, API_HOST, () => {
  console.log(`api on http://${API_HOST}:${API_PORT}`);
});
// Tests new models by itself (see modules/evaluation/test-worker.ts).
if (process.env.TEST_WORKER !== 'off') startTestWorker();
