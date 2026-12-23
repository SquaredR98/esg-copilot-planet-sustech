/**
 * What: the data module's URLs end to end, against the real database.
 * Needs: Postgres up (seeded demo users). Uses org02 for anything it
 *   creates, so org01's real dataset is never touched.
 * Side effects: each run adds an org02 dataset "test …", queues one ingest
 *   job (the worker reads the file if it is running) and writes activity
 *   log rows (file.upload, file.delete).
 */
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.express.js';
import { signToken } from '../auth/index.js';

// Real seeded users (see packages/shared seed).
const ORG01_ANALYST = signToken({
  id: 'u_52d33871fbe8',
  customerId: 'org01',
  role: 'analyst',
  accessGroups: ['all_staff'],
});
const ORG02_ADMIN = signToken({
  id: 'u_3eb41d75069a',
  customerId: 'org02',
  role: 'admin',
  accessGroups: ['all_staff'],
});
const ORG01_DATASET = 'ds_61d74b93d4af';
const ORG01_FILE = 'f_908e9356ce0d';

const app = createApp();
const as = (token: string) => ({ Authorization: `Bearer ${token}` });

describe('who may call what', () => {
  it('no token -> 401, analyst -> 403 on admin routes', async () => {
    expect((await request(app).get('/api/datasets')).status).toBe(401);
    const r = await request(app).get('/api/datasets').set(as(ORG01_ANALYST));
    expect(r.status).toBe(403);
  });

  it("another org's dataset and file look like they don't exist", async () => {
    const h = as(ORG02_ADMIN);
    const ds = await request(app).get(`/api/datasets/${ORG01_DATASET}`).set(h);
    const view = await request(app).get(`/api/files/${ORG01_FILE}/view`).set(h);
    const del = await request(app).delete(`/api/files/${ORG01_FILE}`).set(h);
    expect([ds.status, view.status, del.status]).toEqual([404, 404, 404]);
  });

  it('analyst can open their own org file and the library', async () => {
    const h = as(ORG01_ANALYST);
    const view = await request(app).get(`/api/files/${ORG01_FILE}/view`).set(h);
    expect(view.status).toBe(200);
    expect(view.headers['content-disposition']).toContain('inline');
    const lib = await request(app).get('/api/library').set(h);
    expect(lib.body.length).toBeGreaterThan(0);
    expect(lib.body[0]).not.toHaveProperty('storageUri');
  });
});

describe('upload -> duplicate -> delete (org02)', () => {
  it('runs the whole life of a file', async () => {
    const h = as(ORG02_ADMIN);
    const ds = await request(app)
      .post('/api/datasets')
      .set(h)
      .send({ name: `test ${Date.now()}` });
    expect(ds.status).toBe(200);
    const id = ds.body.id as string;
    // Unique bytes each run, so it's never a duplicate of an earlier run.
    const bytes = Buffer.from(`# Test note\n\nWater used: ${Date.now()} kL.\n`);
    const send = () =>
      request(app)
        .post(`/api/datasets/${id}/files`)
        .set(h)
        .attach('file', bytes, 'note.md');

    const first = await send();
    expect(first.body).toMatchObject({ duplicate: false, version: 1 });
    const again = await send();
    expect(again.body).toEqual({
      fileId: first.body.fileId,
      duplicate: true,
      jobId: null,
    });

    const detail = await request(app).get(`/api/datasets/${id}`).set(h);
    expect(detail.body.current.version).toBe(1);
    expect(detail.body.files.map((f: { id: string }) => f.id)).toEqual([
      first.body.fileId,
    ]);

    const del = await request(app)
      .delete(`/api/files/${first.body.fileId}`)
      .set(h);
    expect(del.body).toEqual({ retiredVersions: [1], created: [2] });
    const gone = await request(app)
      .get(`/api/files/${first.body.fileId}/view`)
      .set(h);
    expect(gone.status).toBe(404);
  });

  it('a .pdf that is not really a PDF -> 415, no file -> 400', async () => {
    const h = as(ORG02_ADMIN);
    const ds = await request(app)
      .post('/api/datasets')
      .set(h)
      .send({ name: 'test 415' });
    const url = `/api/datasets/${ds.body.id}/files`;
    const fake = await request(app)
      .post(url)
      .set(h)
      .attach('file', Buffer.from('just text'), 'report.pdf');
    expect(fake.status).toBe(415);
    const none = await request(app)
      .post(url)
      .set(h)
      .field('accessGroup', 'all_staff');
    expect(none.status).toBe(400);
  });

  it('empty dataset name -> 400 with the reason', async () => {
    const r = await request(app)
      .post('/api/datasets')
      .set(as(ORG02_ADMIN))
      .send({ name: '  ' });
    expect(r.status).toBe(400);
    expect(r.body.issues[0].path).toBe('name');
  });
});
