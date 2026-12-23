/**
 * What: the training module's URLs, against the test database.
 * Never starts a real job (the GPU trainer would pick it up): every start
 *   request here is one that must be refused. The happy path is checked
 *   with a real training run from the Training page.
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
import {
  ORG01_VERSION as ORG01_V3,
  TRAINABLE_EXAMPLES,
} from '../../test/fixtures.js';

const app = createApp();
const estimate = (v: string, preset: string) =>
  `/api/training-estimate?datasetVersionId=${v}&preset=${preset}`;

describe('estimate', () => {
  it('usable examples counted; standard = 2 epochs', async () => {
    const h = as(ORG01_ADMIN);
    const quick = await request(app).get(estimate(ORG01_V3, 'quick')).set(h);
    expect(quick.body).toMatchObject({
      trainable: TRAINABLE_EXAMPLES,
      minimum: 10,
    });
    expect(quick.body.estimate.examples).toBe(TRAINABLE_EXAMPLES);
    const std = await request(app).get(estimate(ORG01_V3, 'standard')).set(h);
    expect(std.body.estimate.examples).toBe(2 * TRAINABLE_EXAMPLES);
  });

  it('analyst -> 403, other org -> 404, bad preset -> 400', async () => {
    const a = await request(app)
      .get(estimate(ORG01_V3, 'quick'))
      .set(as(ORG01_ANALYST));
    const o = await request(app)
      .get(estimate(ORG01_V3, 'quick'))
      .set(as(ORG02_ADMIN));
    const b = await request(app)
      .get(estimate(ORG01_V3, 'huge'))
      .set(as(ORG01_ADMIN));
    expect([a.status, o.status, b.status]).toEqual([403, 404, 400]);
  });
});

describe('start (refusals only)', () => {
  const start = (token: string, body: object, key?: string) => {
    const r = request(app).post('/api/training-jobs').set(as(token));
    return (key ? r.set('Idempotency-Key', key) : r).send(body);
  };

  it('no Idempotency-Key -> 400; other org version -> 404', async () => {
    const body = { datasetVersionId: ORG01_V3, preset: 'quick' };
    const noKey = await start(ORG01_ADMIN, body);
    expect(noKey.status).toBe(400);
    const other = await start(ORG02_ADMIN, body, `test-${Date.now()}`);
    expect(other.status).toBe(404);
  });

  it('a version with no examples -> 409 with the count', async () => {
    const h = as(ORG02_ADMIN);
    const ds = await request(app)
      .post('/api/datasets')
      .set(h)
      .send({ name: `test ${Date.now()}` });
    const up = await request(app)
      .post(`/api/datasets/${ds.body.id}/files`)
      .set(h)
      .attach('file', Buffer.from(`# N\n\nGas: ${Date.now()} m3.\n`), 'n.md');
    const versionId = (
      await request(app).get(`/api/datasets/${ds.body.id}`).set(h)
    ).body.current.id;
    await request(app).delete(`/api/files/${up.body.fileId}`).set(h);
    const r = await start(
      ORG02_ADMIN,
      { datasetVersionId: versionId, preset: 'quick' },
      `test-${Date.now()}`,
    );
    expect(r.status).toBe(409);
    expect(r.body.error).toBe('only 0 usable training examples; need 10');
  });
});

describe('jobs', () => {
  it('list is per org; unknown job -> 404 for get and cancel', async () => {
    const list = await request(app)
      .get('/api/training-jobs')
      .set(as(ORG02_ADMIN));
    expect(list.status).toBe(200);
    expect(Array.isArray(list.body)).toBe(true);
    const get = await request(app)
      .get('/api/training-jobs/tj_nope')
      .set(as(ORG01_ANALYST));
    const cancel = await request(app)
      .post('/api/training-jobs/tj_nope/cancel')
      .set(as(ORG01_ADMIN));
    expect([get.status, cancel.status]).toEqual([404, 404]);
    expect(cancel.body.error).toBe('not found or already finished');
  });
});
