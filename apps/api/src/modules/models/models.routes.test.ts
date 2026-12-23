/**
 * What: the models module: list, publish refusals, and the gate rule.
 * Never publishes: org01 has no trained model yet (23 Dec 2026), only the
 *   shared base model, which no organisation may publish.
 */
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.express.js';
import { as, ORG01_ADMIN, ORG01_ANALYST } from '../../test/tokens.js';
import { isWorse } from './quality-gate.js';

const app = createApp();

describe('GET /api/models', () => {
  it('any role sees the shared base model', async () => {
    const r = await request(app).get('/api/models').set(as(ORG01_ANALYST));
    expect(r.status).toBe(200);
    expect(r.body).toContainEqual(
      expect.objectContaining({
        id: 'base',
        shared: true,
        status: 'published',
      }),
    );
  });
});

describe('POST /api/models/:id/publish', () => {
  it('analyst -> 403; the shared base model -> 404', async () => {
    const a = await request(app)
      .post('/api/models/base/publish')
      .set(as(ORG01_ANALYST))
      .send({});
    const base = await request(app)
      .post('/api/models/base/publish')
      .set(as(ORG01_ADMIN))
      .send({});
    expect([a.status, base.status]).toEqual([403, 404]);
  });
});

describe('isWorse (the quality gate)', () => {
  it('blocks lower scores and any leak', () => {
    expect(
      isWorse({ overall: 0.71, leakage_failures: 0 }, { overall: 0.68 }),
    ).toBe(false);
    expect(
      isWorse({ overall: 0.9, leakage_failures: 1 }, { overall: 0.68 }),
    ).toBe(true);
    expect(isWorse({ overall: 0.6 }, { overall: 0.68 })).toBe(true);
    expect(isWorse({}, {})).toBe(false);
  });
});
