/**
 * What: proves the request guards work, without a database.
 * Each test builds a tiny app: one route behind the middleware under test.
 */
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { signToken } from '../modules/auth/index.js';
import { authenticate } from './authenticate.js';
import { errorHandler } from './error-handler.js';
import { requestId } from './request-id.js';
import { requireAdmin } from './require-admin.js';

function appWith(...guards: express.RequestHandler[]) {
  const app = express();
  app.use(requestId);
  app.get('/x', ...guards, (req, res) => {
    res.json({ customerId: req.principal?.customerId });
  });
  app.use(errorHandler);
  return app;
}
const user = (role: 'admin' | 'analyst') => ({
  id: 'u_test',
  customerId: 'org01',
  role,
  accessGroups: ['all_staff'],
});
const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });

describe('authenticate', () => {
  const app = appWith(authenticate);

  it('no token -> 401', async () => {
    const r = await request(app).get('/x');
    expect(r.status).toBe(401);
    expect(r.body).toEqual({ error: 'invalid token' });
  });

  it('token signed with another secret -> 401', async () => {
    const forged = jwt.sign({ sub: 'u', cid: 'org02' }, 'not-our-secret');
    expect((await request(app).get('/x').set(bearer(forged))).status).toBe(401);
  });

  it('unsigned token (alg "none") -> 401', async () => {
    const none = jwt.sign({ sub: 'u', cid: 'org02' }, '', {
      algorithm: 'none',
    });
    expect((await request(app).get('/x').set(bearer(none))).status).toBe(401);
  });

  it('valid token -> caller comes from the token', async () => {
    const r = await request(app)
      .get('/x')
      .set(bearer(signToken(user('analyst'))));
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ customerId: 'org01' });
  });

  it('valid token in the session cookie -> same caller', async () => {
    const r = await request(app)
      .get('/x')
      .set('Cookie', `theme=dark; esg_session=${signToken(user('admin'))}`);
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ customerId: 'org01' });
  });

  it('forged token in the cookie -> 401', async () => {
    const forged = jwt.sign({ sub: 'u', cid: 'org02' }, 'not-our-secret');
    const r = await request(app)
      .get('/x')
      .set('Cookie', `esg_session=${forged}`);
    expect(r.status).toBe(401);
  });
});

describe('requireAdmin', () => {
  const app = appWith(authenticate, requireAdmin);

  it('analyst -> 403', async () => {
    const r = await request(app)
      .get('/x')
      .set(bearer(signToken(user('analyst'))));
    expect(r.status).toBe(403);
    expect(r.body).toEqual({ error: 'admin only' });
  });

  it('admin -> 200', async () => {
    const r = await request(app)
      .get('/x')
      .set(bearer(signToken(user('admin'))));
    expect(r.status).toBe(200);
  });
});

describe('errorHandler', () => {
  it('hides server error details, keeps the request id', async () => {
    const app = express();
    app.use(requestId);
    app.use((req, _res, next) => {
      req.log = { error: () => {} } as never; // no logger in this test
      next();
    });
    app.get('/boom', () => {
      throw new Error('SELECT * FROM app_user -- secret detail');
    });
    app.use(errorHandler);
    const r = await request(app).get('/boom');
    expect(r.status).toBe(500);
    expect(r.body.error).toBe('Internal error');
    expect(JSON.stringify(r.body)).not.toContain('SELECT');
    expect(r.body.requestId).toBe(r.headers['x-request-id']);
  });
});
