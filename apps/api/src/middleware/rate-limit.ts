/**
 * What: limits how many requests one caller can make per minute.
 * Called by: app.ts (apiRateLimit, all routes) and auth.routes.ts
 *   (loginRateLimit, the login route only).
 * Calls: express-rate-limit (counts in memory).
 *
 * Examples:
 *   6th login attempt from one IP within a minute
 *     -> 429 { error: 'Too many requests, try again in a minute' }
 *   RATE_LIMIT_PER_MINUTE (default 60) requests from one signed-in user
 *     -> the next one gets 429 until the minute is over
 *
 * Functions, not constants: each app (and each test) gets its own counters.
 * Production note: in-memory counters are per API instance; several instances
 * need a shared store (Redis). See SCALING.md.
 */
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { env } from '@esg/shared';

const TOO_MANY = { error: 'Too many requests, try again in a minute' };

/** Password guessing: 5 tries per minute per IP. */
export function loginRateLimit() {
  return rateLimit({ windowMs: 60_000, limit: 5, message: TOO_MANY });
}

/** Everything: per signed-in user (token), or per IP when not signed in. */
export function apiRateLimit() {
  return rateLimit({
    windowMs: 60_000,
    limit: env().RATE_LIMIT_PER_MINUTE,
    message: TOO_MANY,
    // the token's last 24 characters (its signature) identify the session
    // ipKeyGenerator: an IPv6 caller counts per /56 block, so they can't
    // dodge the limit by rotating through their many addresses
    keyGenerator: (req) =>
      req.headers.authorization?.slice(-24) ??
      ipKeyGenerator(req.ip ?? 'unknown'),
  });
}
