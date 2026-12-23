/**
 * What: limits how many requests a caller can make per minute.
 *   loginRateLimit  5 login tries per minute per IP (password guessing)
 *   apiRateLimit    every route, two limits in a row:
 *                   per user      RATE_LIMIT_PER_MINUTE (default 60);
 *                                 not signed in: per IP
 *                   per customer  CUSTOMER_RATE_LIMIT_PER_MINUTE (default
 *                                 600), all its users together, so one
 *                                 busy customer can't crowd out the others
 * Called by: app.ts (apiRateLimit) and auth.routes.ts (loginRateLimit).
 * Calls: express-rate-limit, pg-rate-store.ts (counts shared by every API
 *   copy; RATE_LIMIT_STORE=memory counts per process, used in tests).
 *
 * Examples:
 *   6th login attempt from one IP within a minute
 *     -> 429 { error: 'Too many requests, try again in a minute' }
 *   61st request of analyst@org01 in a minute, from ANY API copy -> 429
 *   601st request of all org01 users together -> 429 for org01 only
 *
 * Who is calling is read from the verified token (cookie or Bearer), so a
 * forged token counts as "not signed in" (per IP).
 */
import type { Request } from 'express';
import { ipKeyGenerator, type Options, rateLimit } from 'express-rate-limit';
import { env } from '@esg/shared';
import { requestToken, verifyToken } from '../modules/auth/index.js';
import { PgRateStore } from './pg-rate-store.js';

const TOO_MANY = { error: 'Too many requests, try again in a minute' };

// ipKeyGenerator: an IPv6 caller counts per /56 block, so they can't dodge
// the limit by rotating through their many addresses
const ipOf = (req: Request) => ipKeyGenerator(req.ip ?? 'unknown');
const callerOf = (req: Request) => verifyToken(requestToken(req));

/** One limiter; its counters in Postgres unless RATE_LIMIT_STORE=memory. */
function limiter(name: string, o: Partial<Options>) {
  const store =
    env().RATE_LIMIT_STORE === 'postgres'
      ? new PgRateStore(`${name}:`)
      : undefined; // express-rate-limit's memory store
  return rateLimit({ windowMs: 60_000, message: TOO_MANY, store, ...o });
}

/** Password guessing: 5 tries per minute per IP. */
export function loginRateLimit() {
  return limiter('login', { limit: 5, keyGenerator: ipOf });
}

/** Per user (or IP), then per customer. Use as app.use(...apiRateLimit()). */
export function apiRateLimit() {
  return [
    limiter('user', {
      limit: env().RATE_LIMIT_PER_MINUTE,
      keyGenerator: (req) => callerOf(req)?.userId ?? `ip-${ipOf(req)}`,
    }),
    limiter('customer', {
      limit: env().CUSTOMER_RATE_LIMIT_PER_MINUTE,
      keyGenerator: (req) => callerOf(req)?.customerId ?? '',
      skip: (req) => !callerOf(req), // not signed in: the user limit only
    }),
  ];
}
