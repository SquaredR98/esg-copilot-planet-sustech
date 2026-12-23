/**
 * What: the model list: the organisation's own models plus the shared base
 *   model every organisation starts with.
 * Called by: models.controller.ts (GET /api/models).
 * Calls: models.repository.ts.
 *
 * Example (org01, 23 Dec 2026):
 *   listModels('org01') -> [{ id: 'base', status: 'published', scores: {},
 *     shared: true, … }]
 */
import { env } from '@esg/shared';
import * as models from './models.repository.js';

export async function listModels(customerId: string) {
  const shared = env().SHARED_CUSTOMER_ID;
  const rows = await models.listModels([customerId, shared]);
  return rows.map((m) => ({ ...m, shared: m.customerId === shared }));
}
