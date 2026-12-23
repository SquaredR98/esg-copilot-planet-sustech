/**
 * What: the examples module's URLs end to end, against the test database
 *   (org01's version and its 26 examples: test/fixtures.ts).
 * Never starts a real generation (the only generate calls are refused).
 */
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { db, trainingExample } from '@esg/shared/db';
import { createApp } from '../../app.js';
import {
  EXAMPLE_APPROVED as APPROVED,
  EXAMPLE_COUNTS,
  ORG01_VERSION as V3,
  TOTAL_EXAMPLES,
} from '../../test/fixtures.js';
import {
  as,
  ORG01_ADMIN,
  ORG01_ANALYST,
  ORG02_ADMIN,
} from '../../test/tokens.js';

const app = createApp();
const examplesOf = (v: string) => `/api/versions/${v}/examples`;

describe('who may call what', () => {
  it('analyst -> 403; another org -> 404 for version and example', async () => {
    const a = await request(app).get(examplesOf(V3)).set(as(ORG01_ANALYST));
    expect(a.status).toBe(403);
    const h = as(ORG02_ADMIN);
    const list = await request(app).get(examplesOf(V3)).set(h);
    const patch = await request(app)
      .patch(`/api/examples/${APPROVED}`)
      .set(h)
      .send({ status: 'removed' });
    expect([list.status, patch.status]).toEqual([404, 404]);
  });
});

describe('list', () => {
  it('first page, with counts over the whole version', async () => {
    const r = await request(app).get(examplesOf(V3)).set(as(ORG01_ADMIN));
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ total: TOTAL_EXAMPLES, pageSize: 20 });
    expect(r.body.rows).toHaveLength(20);
    const sum = r.body.groups.reduce(
      (s: number, g: { n: number }) => s + g.n,
      0,
    );
    expect(sum).toBe(TOTAL_EXAMPLES);
    expect(r.body.rows[0].kind).toBe('qa'); // real questions come first
  });

  it('filters by kind; bad query -> 400', async () => {
    const h = as(ORG01_ADMIN);
    const r = await request(app)
      .get(`${examplesOf(V3)}?kind=refuse`)
      .set(h);
    const kinds = r.body.rows.map((x: { kind: string }) => x.kind);
    expect(kinds).toEqual(Array(EXAMPLE_COUNTS.refuse).fill('refuse'));
    const bad = await request(app)
      .get(`${examplesOf(V3)}?page=-1`)
      .set(h);
    expect(bad.status).toBe(400);
  });
});

describe('generate', () => {
  it('count must be 20, 40 or 80', async () => {
    const r = await request(app)
      .post(`${examplesOf(V3)}/generate`)
      .set(as(ORG01_ADMIN))
      .send({ count: 33 });
    expect(r.status).toBe(400);
  });

  it('refused while a file is still being read (409)', async () => {
    const h = as(ORG02_ADMIN);
    const ds = await request(app)
      .post('/api/datasets')
      .set(h)
      .send({ name: `test ${Date.now()}` });
    const up = await request(app)
      .post(`/api/datasets/${ds.body.id}/files`)
      .set(h)
      .attach(
        'file',
        Buffer.from(`# Note\n\nSteam: ${Date.now()} t.\n`),
        'n.md',
      );
    const detail = await request(app).get(`/api/datasets/${ds.body.id}`).set(h);
    const r = await request(app)
      .post(`${examplesOf(detail.body.current.id)}/generate`)
      .set(h)
      .send({ count: 20 });
    await request(app).delete(`/api/files/${up.body.fileId}`).set(h);
    expect(r.status).toBe(409);
    expect(r.body.error).toBe('wait until every file is read');
  });
});

describe('edit', () => {
  const stored = async () =>
    (
      await db()
        .select()
        .from(trainingExample)
        .where(eq(trainingExample.id, APPROVED))
    )[0]!;

  it('rebuilds the target; text put back = same bytes', async () => {
    const before = await stored();
    const h = as(ORG01_ADMIN);
    const url = `/api/examples/${APPROVED}`;
    const edited = await request(app)
      .patch(url)
      .set(h)
      .send({ answer: 'Edited.' });
    expect(edited.body).toEqual({ ok: true });
    expect((await stored()).target).toContain('"answer":"Edited. [1]"');

    await request(app).patch(url).set(h).send({ answer: before.answer });
    const after = await stored();
    expect(after.target).toBe(before.target);
    expect(after.prompt).toEqual(before.prompt);
  });
});
