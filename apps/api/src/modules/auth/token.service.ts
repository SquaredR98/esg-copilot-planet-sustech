/**
 * What: creates and checks login tokens (JWT, signed with JWT_SECRET, 1 hour).
 * Called by: auth.service.ts (signToken after a good password),
 *   middleware/authenticate.ts (verifyToken on every protected request).
 * Calls: jsonwebtoken.
 *
 * Example:
 *   signToken({ id: 'u_3a53…', customerId: 'org01', role: 'admin',
 *               accessGroups: ['all_staff', 'finance'] })
 *   -> 'eyJhbGciOiJIUzI1NiIs…'  (claims: sub, cid, role, groups, iat, exp)
 *   verifyToken(that token)  -> { userId: 'u_3a53…', customerId: 'org01', … }
 *   verifyToken('garbage') or an expired token -> null
 *
 * Production: an OIDC provider (Auth0 / Keycloak / Entra ID) issues tokens;
 * only verifyToken would change (check their key instead of our secret).
 */
import jwt from 'jsonwebtoken';
import { env } from '@esg/shared';
import type { Principal } from '../../common/principal.js';

const ALGORITHM = 'HS256';
const LIFETIME = '1h';

interface Claims {
  sub: string;
  cid: string;
  role: Principal['role'];
  groups: string[];
}

export function signToken(u: {
  id: string;
  customerId: string;
  role: Principal['role'];
  accessGroups: string[];
}): string {
  const claims: Claims = {
    sub: u.id,
    cid: u.customerId,
    role: u.role,
    groups: u.accessGroups,
  };
  return jwt.sign(claims, env().JWT_SECRET, {
    algorithm: ALGORITHM,
    expiresIn: LIFETIME,
  });
}

export function verifyToken(token: string): Principal | null {
  try {
    const c = jwt.verify(token, env().JWT_SECRET, {
      algorithms: [ALGORITHM], // never accept "none" or another algorithm
    }) as Claims;
    return {
      userId: c.sub,
      customerId: c.cid,
      role: c.role,
      accessGroups: c.groups ?? [],
    };
  } catch {
    return null; // bad signature, expired, malformed
  }
}
