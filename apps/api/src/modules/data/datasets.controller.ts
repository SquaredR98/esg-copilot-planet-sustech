/**
 * What: HTTP in/out for datasets. Reads the request, calls the service,
 *   replies. No rules here.
 * Called by: data.routes.ts.
 * Calls: datasets.service.ts.
 *
 * Examples:
 *   GET  /api/datasets            -> 200 [{ id: 'ds_61d7…', name: 'Main' }]
 *   POST /api/datasets { name }   -> 200 { id: 'ds_…' }
 *   GET  /api/datasets/ds_61d7…   -> 200 { dataset, current, versions,
 *                                          files }  (or 404)
 */
import type { Request, Response } from 'express';
import { principalOf } from '../../common/principal.js';
import type { z } from 'zod';
import type { CreateDatasetBody } from './data.schemas.js';
import * as datasetsService from './datasets.service.js';

export async function list(req: Request, res: Response): Promise<void> {
  const p = principalOf(req);
  res.json(await datasetsService.listDatasets(p.customerId));
}

export async function create(req: Request, res: Response): Promise<void> {
  const p = principalOf(req);
  const body = req.body as z.infer<typeof CreateDatasetBody>;
  res.json(await datasetsService.createDataset(p.customerId, body.name));
}

export async function detail(req: Request, res: Response): Promise<void> {
  const p = principalOf(req);
  const id = String(req.params.id);
  res.json(await datasetsService.getDatasetDetail(id, p.customerId));
}
