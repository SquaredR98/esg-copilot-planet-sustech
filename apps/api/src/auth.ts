/**
 * Login issues real signed JWTs (1 hour). The demo checks an email + password
 * (routes/auth.ts); in production an OIDC provider (Auth0 / Keycloak / Entra
 * ID) issues the token instead — the verification below stays the same.
 *
 * Identity (customerId, role, accessGroups) ALWAYS comes from the verified
 * token, never from request bodies or query params.
 */
import jwt from '@fastify/jwt';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { env } from '@esg/shared';

export interface Principal {
  userId: string;
  customerId: string;
  role: 'admin' | 'analyst';
  accessGroups: string[];
}

interface Claims {
  sub: string;
  cid: string;
  role: Principal['role'];
  groups: string[];
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: Claims;
    user: Claims;
  }
}
declare module 'fastify' {
  interface FastifyRequest {
    principal: Principal;
  }
  interface FastifyInstance {
    authenticate: (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requireAdmin: (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

export const authPlugin = fp(async (app: FastifyInstance) => {
  await app.register(jwt, {
    secret: env().JWT_SECRET,
    sign: { expiresIn: '1h' },
  });

  app.decorate(
    'authenticate',
    async (req: FastifyRequest, reply: FastifyReply) => {
      try {
        const c = await req.jwtVerify<Claims>();
        req.principal = {
          userId: c.sub,
          customerId: c.cid,
          role: c.role,
          accessGroups: c.groups ?? [],
        };
      } catch {
        return reply.code(401).send({ error: 'invalid token' });
      }
    },
  );

  app.decorate(
    'requireAdmin',
    async (req: FastifyRequest, reply: FastifyReply) => {
      await app.authenticate(req, reply);
      if (!reply.sent && req.principal.role !== 'admin')
        return reply.code(403).send({ error: 'admin only' });
    },
  );
});

export function issueToken(
  app: FastifyInstance,
  u: {
    id: string;
    customerId: string;
    role: Principal['role'];
    accessGroups: string[];
  },
) {
  return app.jwt.sign({
    sub: u.id,
    cid: u.customerId,
    role: u.role,
    groups: u.accessGroups,
  });
}
