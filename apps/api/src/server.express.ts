/**
 * What: starts the Express app on a port.
 * Run: pnpm --filter @esg/api dev:express   (http://127.0.0.1:8001)
 *
 * TEMPORARY (23 Dec 2026): port 8001 so it runs next to the Fastify API on
 * 8000 during the move. At the switch it takes API_PORT (8000) and the name
 * server.ts.
 */
import { env } from '@esg/shared';
import { createApp } from './app.express.js';

const PORT = Number(process.env.EXPRESS_PORT ?? 8001);

createApp().listen(PORT, env().API_HOST, () => {
  console.log(`express api on http://${env().API_HOST}:${PORT}`);
});
