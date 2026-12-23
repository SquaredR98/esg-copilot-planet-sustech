/**
 * What: the admin URLs against the test database (the 4 seeded login
 *   rows make paging testable from the first run; the answers test asks
 *   "hi" first so there is an answer to list).
 */
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import {
  as,
  ORG01_ADMIN,
  ORG01_ANALYST,
  ORG02_ADMIN,
} from '../../test/tokens.js';

const app = createApp();

describe('admin', () => {
  it('analyst -> 403 on every admin URL', async () => {
    const h = as(ORG01_ANALYST);
    const o = await request(app).get('/api/admin/overview').set(h);
    const a = await request(app).get('/api/admin/activity').set(h);
    expect([o.status, a.status]).toEqual([403, 403]);
  });

  it('overview: 14 days; total = sum of the status counts', async () => {
    const r = await request(app)
      .get('/api/admin/overview')
      .set(as(ORG01_ADMIN));
    expect(r.body.days).toBe(14);
    const sum = r.body.byStatus.reduce(
      (s: number, x: { n: number }) => s + x.n,
      0,
    );
    expect(r.body.totalQuestions).toBe(sum);
    expect(r.body.latencyMs).toHaveProperty('p95');
  });

  it('activity pages go backwards with ?before=next', async () => {
    const h = as(ORG01_ADMIN);
    const first = await request(app).get('/api/admin/activity?limit=2').set(h);
    expect(first.body.rows).toHaveLength(2);
    expect(first.body.next).toBe(first.body.rows[1].id);
    const second = await request(app)
      .get(`/api/admin/activity?limit=2&before=${first.body.next}`)
      .set(h);
    expect(second.body.rows[0].id).toBeLessThan(first.body.next);
    const bad = await request(app).get('/api/admin/activity?limit=500').set(h);
    expect(bad.status).toBe(400);
  });

  it("an org never sees another org's events", async () => {
    const r = await request(app)
      .get('/api/admin/activity?limit=100')
      .set(as(ORG02_ADMIN));
    const emails = r.body.rows.map((x: { userEmail: string }) => x.userEmail);
    expect(emails).not.toContain('admin@org01.test');
  });
});

describe('answers', () => {
  it("admin sees own org's answers with trace; analyst 403", async () => {
    const asker = as(ORG01_ANALYST);
    const c = await request(app).post('/api/conversations').set(asker);
    await request(app)
      .post(`/api/conversations/${c.body.conversationId}/messages`)
      .set(asker)
      .send({ question: 'hi' });
    // other test files ask questions at the same time: find ours
    const own = await request(app)
      .get('/api/admin/answers?limit=50')
      .set(as(ORG01_ADMIN));
    const mine = own.body.rows.find(
      (x: { question: string }) => x.question === 'hi',
    );
    expect(mine).toMatchObject({
      question: 'hi',
      userEmail: 'analyst@org01.test',
      trace: { modelVersion: expect.any(String), ms: expect.any(Number) },
    });
    const denied = await request(app).get('/api/admin/answers').set(asker);
    const other = await request(app)
      .get('/api/admin/answers?limit=50')
      .set(as(ORG02_ADMIN));
    const emails = other.body.rows.map(
      (x: { userEmail: string }) => x.userEmail,
    );
    expect(denied.status).toBe(403);
    expect(emails).not.toContain('analyst@org01.test');
  });
});
