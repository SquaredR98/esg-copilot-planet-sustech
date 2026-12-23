/**
 * What: reviewing examples: one page of them (with counts and generation
 *   progress), and "approve all".
 * Called by: examples.controller.ts.
 * Calls: data module (requireVersion), examples.repository.ts, audit.
 *
 * Example (org01 v3):
 *   listExamples('org01', 'dsv_dd2bf7f8d093', { page: 0 }) ->
 *     { rows: [20 examples], total: 40, pageSize: 20,
 *       groups: [{ kind: 'qa', status: 'kept', split: 'train', n: 26 }, …],
 *       generation: { state: 'done', total: 40, kept: 39, … } }
 *   approveAll(admin, 'dsv_dd2bf7f8d093') -> { approved: 39 }
 *     (every 'kept' one; removed ones stay removed)
 *
 * Status meaning: kept = passed the automatic checks, waiting for a person;
 * approved = a person said yes; removed = never used for training.
 */
import type { Principal } from '../../common/principal.js';
import { recordEvent } from '../audit/index.js';
import { requireVersion } from '../data/index.js';
import * as examples from './examples.repository.js';
import type { ListQuery } from './examples.schemas.js';

export async function listExamples(
  customerId: string,
  versionId: string,
  q: ListQuery,
) {
  const v = await requireVersion(versionId, customerId);
  const [rows, total, groups] = await Promise.all([
    examples.listExamplePage(v.id, q),
    examples.countExamples(v.id, q),
    examples.countGroups(v.id),
  ]);
  return {
    rows,
    total,
    pageSize: examples.PAGE_SIZE,
    groups,
    generation: v.generation,
  };
}

export async function approveAll(p: Principal, versionId: string) {
  const v = await requireVersion(versionId, p.customerId);
  const approved = await examples.approveAllKept(v.id);
  await recordEvent({
    customerId: p.customerId,
    userId: p.userId,
    action: 'examples.approve_all',
    target: v.id,
    detail: { count: approved },
  });
  return { approved };
}
