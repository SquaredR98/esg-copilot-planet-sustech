/**
 * What: who the API rate limit counts (memory store, as in all tests):
 *   per signed-in user, whether the token comes as a cookie or a Bearer
 *   header, and not per IP: another user on the same IP is not blocked.
 */
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { env } from '@esg/shared';
import { ORG01_ADMIN, ORG01_ANALYST } from '../test/tokens.js';
import { apiRateLimit } from './rate-limit.js';

function app() {
  const a = express();
  a.use(...apiRateLimit());
  a.get('/x', (_req, res) => {
    res.json({ ok: true });
  });
  return a;
}

describe('apiRateLimit', () => {
  it('counts per user: cookie and Bearer are the same user', async () => {
    const a = app();
    const limit = env().RATE_LIMIT_PER_MINUTE;
    for (let i = 0; i < limit; i++) {
      const r = await request(a)
        .get('/x')
        .set(
          i % 2
            ? { Cookie: `esg_session=${ORG01_ANALYST}` }
            : { Authorization: `Bearer ${ORG01_ANALYST}` },
        );
      expect(r.status).toBe(200);
    }
    const over = await request(a)
      .get('/x')
      .set('Cookie', `esg_session=${ORG01_ANALYST}`);
    expect(over.status).toBe(429);
    // same IP, same customer, another user: still fine
    const other = await request(a)
      .get('/x')
      .set('Cookie', `esg_session=${ORG01_ADMIN}`);
    expect(other.status).toBe(200);
  });
});
