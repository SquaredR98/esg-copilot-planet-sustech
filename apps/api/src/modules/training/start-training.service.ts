/**
 * What: "Start training": every check, then a queued job row.
 * Called by: training.controller.ts (POST /api/training-jobs).
 * Calls: data module (requireVersion), jobs/readiness repositories,
 *   estimateTraining (shared), audit.
 *
 * Checks, in order (first failure wins):
 *   1. version is this organisation's           else 404
 *   2. same Idempotency-Key seen before         -> that job (no new one)
 *   3. at least 10 usable examples              else 409 'only 4 usable …'
 *   4. no other job queued or running           else 409 (one GPU)
 *   5. estimated hours fit in the quota left    else 429
 *
 * Example (org01 v3, 35 usable, quota 5 h):
 *   startTraining(admin, { datasetVersionId: 'dsv_dd2b…', preset: 'quick' },
 *                 '3f9c2a7e-…')
 *   -> { jobId, status: 'queued',
 *        estimate: { examples: 35, hours: 0.01, usd: 0 } }
 *   Nothing is sent to a queue: training/trainer.py on the GPU PC polls
 *   training_job for status 'queued' rows.
 */
import { env, estimateTraining, PRESETS } from '@esg/shared';
import type { z } from 'zod';
import { HttpError } from '../../common/http-error.js';
import type { Principal } from '../../common/principal.js';
import { recordEvent } from '../audit/index.js';
import { requireVersion } from '../data/index.js';
import { MIN_TRAIN_EXAMPLES } from './estimate.service.js';
import * as jobs from './jobs.repository.js';
import { countTrainable, findQuota } from './readiness.repository.js';
import type { StartTrainingRequest } from './training.schemas.js';

type Start = z.infer<typeof StartTrainingRequest>;

export async function startTraining(p: Principal, req: Start, key: string) {
  const v = await requireVersion(req.datasetVersionId, p.customerId);
  const seen = await jobs.findJobByKey(p.customerId, key);
  if (seen) return { jobId: seen.id, status: seen.status };

  const trainable = await countTrainable(v.id);
  const estimate = estimateTraining(req.preset, trainable);
  await assertCanStart(p.customerId, trainable, estimate.hours);
  const job = await jobs.insertJob({
    customerId: p.customerId,
    datasetVersionId: v.id,
    baseModel: env().BASE_MODEL_HF,
    preset: req.preset,
    settings: PRESETS[req.preset], // what the trainer will run, for the record
    idempotencyKey: key,
  });
  await recordEvent({
    customerId: p.customerId,
    userId: p.userId,
    action: 'training.start',
    target: job.id,
    detail: { version: v.version, preset: req.preset, examples: trainable },
  });
  return { jobId: job.id, status: job.status, estimate };
}

/** Checks 3–5 above. Throws the reply the page shows. */
async function assertCanStart(
  customerId: string,
  trainable: number,
  hours: number,
) {
  if (trainable < MIN_TRAIN_EXAMPLES)
    throw new HttpError(
      409,
      `only ${trainable} usable training examples; need ${MIN_TRAIN_EXAMPLES}`,
    );
  const active = await jobs.findActiveJob(customerId);
  if (active)
    throw new HttpError(409, `job ${active.id} is still queued or running`);
  const quota = await findQuota(customerId);
  const left = quota.hours - quota.used;
  if (hours > left)
    throw new HttpError(
      429,
      `estimate ${hours} GPU hours, ${left.toFixed(2)} left`,
    );
}
