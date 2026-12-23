/**
 * What: builds the Express app. Read top to bottom: this is the exact order
 *   every request goes through.
 * Called by: server.ts (to listen), tests (supertest, no port needed).
 * Calls: middleware/*, each module's router.
 *
 * Request path, e.g. POST /api/auth/login:
 *   requestId -> requestLogger -> helmet -> cors -> json body (max 1 MB)
 *   -> apiRateLimit -> /api/auth router (loginRateLimit -> validateBody
 *   -> controller) -> [if nothing matched] notFoundHandler
 *   -> [if anything threw] errorHandler
 */
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { docsRouter } from './docs/openapi.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { apiRateLimit } from './middleware/rate-limit.js';
import { requestId } from './middleware/request-id.js';
import { requestLogger } from './middleware/request-logger.js';
import { adminRouter } from './modules/admin/index.js';
import { authRouter } from './modules/auth/index.js';
import { chatRouter } from './modules/chat/index.js';
import { dataRouter } from './modules/data/index.js';
import { examplesRouter } from './modules/examples/index.js';
import { evaluationRouter } from './modules/evaluation/index.js';
import { modelsRouter } from './modules/models/index.js';
import { trainingRouter } from './modules/training/index.js';

const BODY_LIMIT = '1mb'; // uploads use multipart (own limit), not JSON

export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by'); // don't advertise the framework

  app.use(requestId);
  app.use(requestLogger);
  app.use(helmet()); // security headers (no sniffing, no framing, …)
  app.use(cors({ origin: [/localhost/, /127\.0\.0\.1/] }));
  app.use(express.json({ limit: BODY_LIMIT }));
  app.use(...apiRateLimit()); // per user, then per customer

  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });
  app.use('/docs', docsRouter()); // Swagger, built from docs/endpoints.ts
  app.use('/api/auth', authRouter());
  app.use('/api', dataRouter());
  app.use('/api', examplesRouter());
  app.use('/api', trainingRouter());
  app.use('/api', modelsRouter());
  app.use('/api', evaluationRouter());
  app.use('/api', chatRouter());
  app.use('/api/admin', adminRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
