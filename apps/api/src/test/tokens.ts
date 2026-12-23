/**
 * What: login tokens for the test users (test/fixtures.ts), signed directly
 *   with JWT_SECRET from .env, so tests need no password.
 * Called by: *.routes.test.ts.
 *
 * Example: request(app).get('/api/datasets').set(as(ORG02_ADMIN))
 */
import { signToken } from '../modules/auth/index.js';
import { USERS } from './fixtures.js';

const tokenFor = (u: (typeof USERS)[keyof typeof USERS]) =>
  signToken({
    id: u.id,
    customerId: u.customerId,
    role: u.role,
    accessGroups: [...u.accessGroups],
  });

export const ORG01_ADMIN = tokenFor(USERS.org01Admin);
export const ORG01_ANALYST = tokenFor(USERS.org01Analyst);
export const ORG02_ADMIN = tokenFor(USERS.org02Admin);

/** The Authorization header for a token. */
export const as = (token: string) => ({ Authorization: `Bearer ${token}` });
