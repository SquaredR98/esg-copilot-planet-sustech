/**
 * Demo login: email + password, checked against a scrypt hash. Returns a
 * signed JWT (auth.ts). Production: an OIDC provider issues the token
 * instead; nothing after the token changes.
 *
 * - one error for unknown email and wrong password (no account probing)
 * - unknown email still runs a full hash check (same timing)
 * - 5 attempts per minute per IP (password guessing)
 * - every attempt is written to the activity log (audit_log)
 */
import { eq } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { appUser, auditLog, customer, db } from '@esg/shared/db';
import { DUMMY_HASH, verifyPassword } from '@esg/shared/password';
import { issueToken } from '../auth.js';

const INVALID = 'Invalid email or password';

export const authRoutes: FastifyPluginAsyncZod = async (app) => {
  app.post(
    '/api/auth/login',
    {
      config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
      schema: {
        body: z.object({
          email: z.email().max(200),
          password: z.string().min(1).max(200),
        }),
        tags: ['auth'],
      },
    },
    async (req, reply) => {
      const email = req.body.email.toLowerCase();
      const [row] = await db()
        .select({ u: appUser, customerName: customer.name })
        .from(appUser)
        .innerJoin(customer, eq(customer.id, appUser.customerId))
        .where(eq(appUser.email, email));
      const u = row?.u;
      const ok = await verifyPassword(
        req.body.password,
        u?.passwordHash ?? DUMMY_HASH,
      );

      if (!u || !u.passwordHash || !ok) {
        // unknown emails are not stored: that would log personal data
        await db()
          .insert(auditLog)
          .values({
            customerId: u?.customerId ?? 'unknown',
            userId: u?.id ?? null,
            action: 'login_failed',
            detail: { ip: req.ip, requestId: req.id },
          });
        return reply.code(401).send({ error: INVALID });
      }

      await db()
        .insert(auditLog)
        .values({
          customerId: u.customerId,
          userId: u.id,
          action: 'login',
          detail: { ip: req.ip, requestId: req.id },
        });
      return {
        accessToken: issueToken(app, u),
        user: {
          email: u.email,
          role: u.role,
          customerId: u.customerId,
          customerName: row.customerName,
          accessGroups: u.accessGroups,
        },
      };
    },
  );
};
