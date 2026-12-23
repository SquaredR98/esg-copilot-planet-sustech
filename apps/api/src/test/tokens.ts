/**
 * What: login tokens for the seeded demo users, for tests (no password
 *   needed: signed directly with JWT_SECRET from .env).
 * Called by: *.routes.test.ts.
 *
 * Example: request(app).get('/api/datasets').set(as(ORG02_ADMIN))
 */
import { signToken } from '../modules/auth/index.js';

export const ORG01_ADMIN = signToken({
  id: 'u_3a53d5f3a867',
  customerId: 'org01',
  role: 'admin',
  accessGroups: ['all_staff', 'finance'],
});
export const ORG01_ANALYST = signToken({
  id: 'u_52d33871fbe8',
  customerId: 'org01',
  role: 'analyst',
  accessGroups: ['all_staff'],
});
export const ORG02_ADMIN = signToken({
  id: 'u_3eb41d75069a',
  customerId: 'org02',
  role: 'admin',
  accessGroups: ['all_staff'],
});

/** The Authorization header for a token. */
export const as = (token: string) => ({ Authorization: `Bearer ${token}` });

/** org01's real dataset version v3 (40 examples, 35 usable for training). */
export const ORG01_V3 = 'dsv_dd2bf7f8d093';
