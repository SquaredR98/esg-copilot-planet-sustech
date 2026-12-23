/**
 * What: HTTP in/out for the Training page. No rules here.
 * Called by: training.routes.ts.
 * Calls: estimate.service.ts, start-training.service.ts, jobs.service.ts.
 *
 * Examples:
 *   GET  /api/training-estimate?datasetVersionId=dsv_dd2b…&preset=quick
 *        -> { trainable: 35, minimum: 10, estimate, settings, quota }
 *   POST /api/training-jobs { datasetVersionId, preset }
 *        + header Idempotency-Key -> { jobId, status: 'queued', estimate }
 *   GET  /api/training-jobs            -> [jobs, newest first]
 *   GET  /api/training-jobs/:id        -> one job (log tail)
 *   POST /api/training-jobs/:id/cancel -> { status: 'cancelled' }
 */
import type { Request, Response } from 'express';
import type { z } from 'zod';
import { HttpError } from '../../common/http-error.js';
import { parseQuery } from '../../common/parse-query.js';
import { principalOf } from '../../common/principal.js';
import { getEstimate } from './estimate.service.js';
import * as jobsService from './jobs.service.js';
import { startTraining } from './start-training.service.js';
import {
  EstimateQuery,
  IdempotencyKey,
  type StartTrainingRequest,
} from './training.schemas.js';

export async function estimate(req: Request, res: Response): Promise<void> {
  const q = parseQuery(EstimateQuery, req);
  const { customerId } = principalOf(req);
  res.json(await getEstimate(customerId, q.datasetVersionId, q.preset));
}

export async function start(req: Request, res: Response): Promise<void> {
  const key = IdempotencyKey.safeParse(req.get('idempotency-key'));
  if (!key.success) throw new HttpError(400, 'Idempotency-Key header needed');
  const body = req.body as z.infer<typeof StartTrainingRequest>;
  res.json(await startTraining(principalOf(req), body, key.data));
}

export async function list(req: Request, res: Response): Promise<void> {
  res.json(await jobsService.listJobs(principalOf(req).customerId));
}

export async function get(req: Request, res: Response): Promise<void> {
  const { customerId } = principalOf(req);
  res.json(await jobsService.getJob(customerId, String(req.params.id)));
}

export async function cancel(req: Request, res: Response): Promise<void> {
  res.json(await jobsService.cancel(principalOf(req), String(req.params.id)));
}
