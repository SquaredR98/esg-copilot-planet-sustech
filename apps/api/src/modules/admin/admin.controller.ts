/**
 * What: HTTP in/out for the Admin pages. No rules here.
 * Called by: admin.routes.ts.
 * Calls: overview.service.ts, activity.service.ts.
 *
 * Examples:
 *   GET /api/admin/overview          -> { days: 14, perDay, byStatus, … }
 *   GET /api/admin/activity?limit=2  -> { rows: [2 events], next: 209 }
 */
import type { Request, Response } from 'express';
import { parseQuery } from '../../common/parse-query.js';
import { principalOf } from '../../common/principal.js';
import { getActivity } from './activity.service.js';
import { ActivityQuery } from './admin.schemas.js';
import { getOverview } from './overview.service.js';

export async function overview(req: Request, res: Response): Promise<void> {
  res.json(await getOverview(principalOf(req).customerId));
}

export async function activity(req: Request, res: Response): Promise<void> {
  const q = parseQuery(ActivityQuery, req);
  res.json(await getActivity(principalOf(req).customerId, q));
}
