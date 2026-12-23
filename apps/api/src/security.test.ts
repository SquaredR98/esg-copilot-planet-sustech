/**
 * What: the access rules that keep data apart, tested together:
 *   - tenant: an org never sees another org's passages (search, calc and
 *     lookups all filter with visiblePassages)
 *   - access group: Finance-only passages and files are invisible to an
 *     analyst (all_staff) and visible to the finance admin
 *   - the file viewer applies the same two rules (404, not 403, so an
 *     id reveals nothing)
 * Other security tests: auth (common/auth.test.ts), every route locked
 *   (docs/docs.test.ts), cross-org 404s per module, PII masking
 *   (shared/pii.test.ts), planted instructions (chat/answer/guards.test.ts),
 *   leaks in answers (evaluation/score-answer.test.ts + the test set).
 */
import request from 'supertest';
import { db, passage, visiblePassages } from '@esg/shared/db';
import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import {
  FINANCE_FILE,
  FINANCE_PASSAGE,
  ORG01_PASSAGE,
  USERS,
} from './test/fixtures.js';
import { as, ORG01_ADMIN, ORG01_ANALYST } from './test/tokens.js';

const app = createApp();

async function visibleIds(u: (typeof USERS)[keyof typeof USERS]) {
  const scope = { customerId: u.customerId, accessGroups: [...u.accessGroups] };
  const rows = await db()
    .select({ id: passage.id })
    .from(passage)
    .where(visiblePassages(scope));
  return rows.map((r) => r.id);
}

describe('passages a user may see', () => {
  it('analyst: own all_staff passage yes, Finance passage no', async () => {
    const ids = await visibleIds(USERS.org01Analyst);
    expect(ids).toContain(ORG01_PASSAGE);
    expect(ids).not.toContain(FINANCE_PASSAGE);
  });
  it('finance admin: sees the Finance passage', async () => {
    expect(await visibleIds(USERS.org01Admin)).toContain(FINANCE_PASSAGE);
  });
  it('another org: none of org01 passages', async () => {
    const ids = await visibleIds(USERS.org02Admin);
    expect(ids).not.toContain(ORG01_PASSAGE);
    expect(ids).not.toContain(FINANCE_PASSAGE);
  });
});

describe('opening the Finance file', () => {
  it('analyst -> 404, finance admin -> 200', async () => {
    const url = `/api/files/${FINANCE_FILE}/view`;
    const analyst = await request(app).get(url).set(as(ORG01_ANALYST));
    const admin = await request(app).get(url).set(as(ORG01_ADMIN));
    expect([analyst.status, admin.status]).toEqual([404, 200]);
    expect(analyst.text).not.toContain('9,100');
  });
});
