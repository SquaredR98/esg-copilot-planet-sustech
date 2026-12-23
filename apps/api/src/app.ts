import { randomUUID } from 'node:crypto';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import Fastify, { type FastifyError } from 'fastify';
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { env } from '@esg/shared';
import { authPlugin } from './auth.js';
import { adminRoutes } from './routes/admin.js';
import { authRoutes } from './routes/auth.js';
import { chatRoutes } from './routes/chat.js';
import { dataRoutes } from './routes/data.js';
import { exampleRoutes } from './routes/examples.js';
import { fileRoutes } from './routes/files.js';
import { studioRoutes } from './routes/studio.js';

export async function buildApp() {
  const app = Fastify({
    logger: { redact: ['req.headers.authorization'] }, // never log tokens
    // One request id across every step (logs, LLM call, stored trace); echoed
    // back to the client.
    genReqId: () => `req_${randomUUID().slice(0, 8)}`,
    bodyLimit: 1024 * 1024,
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  app.addHook('onSend', async (req, reply) => {
    reply.header('X-Request-ID', req.id);
  });

  // Server errors: details go to the log only, never to the client (they can
  // contain SQL, paths or data). The request id links the reply to the log.
  // Client errors (4xx: validation, auth, rate limit) keep their message.
  app.setErrorHandler((err: FastifyError, req, reply) => {
    const status = err.statusCode ?? 500;
    if (status < 500) return reply.code(status).send(err);
    req.log.error({ err }, 'request failed');
    return reply
      .code(status)
      .send({ error: 'Internal error', requestId: req.id });
  });

  await app.register(cors, { origin: [/localhost/] });
  await app.register(multipart);
  await app.register(authPlugin);
  // Per-user limit when logged in, per-IP otherwise. TODO: per-customer limit +
  // Redis store for multiple API instances.
  await app.register(rateLimit, {
    max: env().RATE_LIMIT_PER_MINUTE,
    timeWindow: '1 minute',
    keyGenerator: (req) =>
      req.headers.authorization ? req.headers.authorization.slice(-24) : req.ip,
  });
  await app.register(swagger, {
    openapi: {
      info: { title: 'ESG Knowledge Copilot API', version: '0.1.0' },
      components: {
        securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } },
      },
      security: [{ bearer: [] }],
    },
    transform: jsonSchemaTransform,
  });
  await app.register(swaggerUi, { routePrefix: '/docs' });

  app.get('/health', async () => ({ ok: true }));
  await app.register(authRoutes);
  await app.register(adminRoutes);
  await app.register(fileRoutes);
  await app.register(dataRoutes);
  await app.register(exampleRoutes);
  await app.register(studioRoutes);
  await app.register(chatRoutes);
  return app;
}
