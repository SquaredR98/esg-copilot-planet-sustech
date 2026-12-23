/**
 * What: starts example generation for a dataset version (a background job;
 *   the worker does the work: apps/worker/src/examples/generate.ts).
 * Called by: examples.controller.ts.
 * Calls: data module (requireVersion), examples.repository.ts
 *   (markGenerationQueued), job queue, audit.
 *
 * Example:
 *   startGeneration(admin of org01, 'dsv_dd2bf7f8d093',
 *                   { count: 40, includeLibrary: false })
 *   -> { jobId: '…' }; version.generation becomes
 *      { state: 'queued', total: 40, done: 0, kept: 0, dropped: {} }
 *   the page then polls GET …/examples and sees, when finished,
 *      { state: 'done', total: 40, done: 41, kept: 39,
 *        dropped: { 'no usable fact': 1, 'answer also in another file': 1 } }
 *
 * Refused with 409: files still being read (version not 'ready'), or a
 * generation already queued/running for this version.
 */
import { QUEUES } from '@esg/shared';
import type { z } from 'zod';
import { HttpError } from '../../common/http-error.js';
import { queue } from '../../common/job-queue.js';
import type { Principal } from '../../common/principal.js';
import { recordEvent } from '../audit/index.js';
import { requireVersion } from '../data/index.js';
import { markGenerationQueued } from './examples.repository.js';
import type { GenerateExamplesRequest } from './examples.schemas.js';

type Request = z.infer<typeof GenerateExamplesRequest>;
const BUSY = ['queued', 'running'];

export async function startGeneration(
  p: Principal,
  versionId: string,
  req: Request,
) {
  const v = await requireVersion(versionId, p.customerId);
  if (v.status !== 'ready')
    throw new HttpError(409, 'wait until every file is read');
  if (v.generation && BUSY.includes(v.generation.state))
    throw new HttpError(409, 'already generating');

  await markGenerationQueued(v.id, req.count);
  const boss = await queue();
  const jobId = await boss.send(
    QUEUES.generateExamples,
    { datasetVersionId: v.id, ...req },
    { singletonKey: `examples:${v.id}` }, // one generation per version
  );
  await recordEvent({
    customerId: p.customerId,
    userId: p.userId,
    action: 'examples.generate',
    target: v.id,
    detail: { version: v.version, ...req },
  });
  return { jobId };
}
