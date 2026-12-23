/**
 * What: reading and cancelling training jobs.
 * Called by: training.controller.ts.
 * Calls: jobs.repository.ts, audit.
 *
 * Example:
 *   getJob('org01', 'tj_…') -> the job row with only the LAST 5000
 *     log (the trainer's printed output; loss per step is in
 *     loss_history, progress 0..1 in progress), polled by the Training page
 *   cancel(admin, 'tj_…') -> { status: 'cancelled' }
 *     a finished job, or another org's -> HttpError 404
 */
import { HttpError } from '../../common/http-error.js';
import type { Principal } from '../../common/principal.js';
import { recordEvent } from '../audit/index.js';
import * as jobs from './jobs.repository.js';

const LOG_TAIL = 5000;

export const listJobs = jobs.listJobs;

export async function getJob(customerId: string, id: string) {
  const job = await jobs.findJob(id, customerId);
  if (!job) throw new HttpError(404, 'not found');
  return { ...job, logs: job.logs.slice(-LOG_TAIL) };
}

/** The trainer sees the status within 2 s and stops without publishing. */
export async function cancel(p: Principal, id: string) {
  const cancelled = await jobs.cancelJob(id, p.customerId);
  if (!cancelled) throw new HttpError(404, 'not found or already finished');
  await recordEvent({
    customerId: p.customerId,
    userId: p.userId,
    action: 'training.cancel',
    target: id,
  });
  return { status: 'cancelled' };
}
