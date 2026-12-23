/**
 * What: HTTP in/out for the Models page. No rules here.
 * Called by: models.routes.ts.
 * Calls: models.service.ts, publish.service.ts.
 *
 * Examples:
 *   GET  /api/models                -> [{ id: 'base', shared: true, … }]
 *   POST /api/models/org01-esg-v1/publish {}
 *        -> { published: 'org01-esg-v1' } or 409
 */
import type { Request, Response } from 'express';
import type { z } from 'zod';
import { principalOf } from '../../common/principal.js';
import type { PublishRequest } from './models.schemas.js';
import { listModels } from './models.service.js';
import { publish as publishModel } from './publish.service.js';

export async function list(req: Request, res: Response): Promise<void> {
  res.json(await listModels(principalOf(req).customerId));
}

export async function publish(req: Request, res: Response): Promise<void> {
  const body = req.body as z.infer<typeof PublishRequest>;
  const id = String(req.params.id);
  res.json(await publishModel(principalOf(req), id, body.overrideReason));
}
