/**
 * What: POST /api/auth/login end to end, against the real database.
 * Needs: Postgres up and DEMO_PASSWORD in .env (the seeded demo users).
 * Side effect: each run adds rows to the activity log (login, login_failed),
 *   just like a person trying to sign in would.
 */
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.express.js';
import { verifyToken } from './index.js';

const PASSWORD = process.env.DEMO_PASSWORD ?? '';
const INVALID = { error: 'Invalid email or password' };
const login = (app: ReturnType<typeof createApp>, body: unknown) =>
  request(app)
    .post('/api/auth/login')
    .send(body as object);

describe('POST /api/auth/login', () => {
  it('right password -> token for the right organisation', async () => {
    const r = await login(createApp(), {
      email: 'Admin@Org01.test', // case does not matter
      password: PASSWORD,
    });
    expect(r.status).toBe(200);
    expect(r.body.user).toMatchObject({
      email: 'admin@org01.test',
      customerId: 'org01',
      customerName: 'Org One',
      role: 'admin',
    });
    expect(verifyToken(r.body.accessToken)?.customerId).toBe('org01');
  });

  it('wrong password and unknown email get the SAME reply', async () => {
    const app = createApp();
    const wrong = await login(app, {
      email: 'admin@org01.test',
      password: 'wrong-password',
    });
    const unknown = await login(app, {
      email: 'nobody@nowhere.test',
      password: 'whatever',
    });
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(wrong.body).toEqual(INVALID);
    expect(unknown.body).toEqual(INVALID);
  });

  it('bad body -> 400 with the reasons', async () => {
    const r = await login(createApp(), { email: 'not-an-email' });
    expect(r.status).toBe(400);
    expect(r.body.issues.map((i: { path: string }) => i.path)).toEqual([
      'email',
      'password',
    ]);
  });

  it('broken JSON -> 400', async () => {
    const r = await request(createApp())
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    expect(r.status).toBe(400);
    expect(r.body).toEqual({ error: 'Invalid JSON' });
  });

  it('6th attempt in a minute -> 429', async () => {
    const app = createApp(); // fresh counters
    const statuses = [];
    for (let i = 0; i < 6; i++)
      statuses.push(
        (await login(app, { email: 'nobody@nowhere.test', password: 'x' }))
          .status,
      );
    expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
  });

  it('every reply carries a request id', async () => {
    const r = await request(createApp()).get('/health');
    expect(r.body).toEqual({ ok: true });
    expect(r.headers['x-request-id']).toMatch(/^req_[0-9a-f]{8}$/);
  });
});
