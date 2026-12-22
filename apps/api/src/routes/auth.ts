/**
 * DEMO ONLY: mock login by email for seeded users. Disabled unless
 * ENABLE_DEV_LOGIN=1. Production uses OIDC.
 */
import { eq } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { env } from '@esg/shared';
import { appUser, db } from '@esg/shared/db';
import { issueToken } from '../auth.js';

export const authRoutes: FastifyPluginAsyncZod = async (app) => {
  app.post(
    '/api/auth/dev-login',
    {
      schema: { body: z.object({ email: z.email() }), tags: ['auth'] },
    },
    async (req, reply) => {
      if (env().ENABLE_DEV_LOGIN !== '1')
        return reply.code(404).send({ error: 'not found' });
      const [u] = await db()
        .select()
        .from(appUser)
        .where(eq(appUser.email, req.body.email));
      if (!u) return reply.code(401).send({ error: 'unknown user' });
      return {
        accessToken: issueToken(app, u),
        user: { email: u.email, role: u.role, customerId: u.customerId },
      };
    },
  );
};
