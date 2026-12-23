/**
 * What: shapes of the training module's requests.
 * Called by: training.routes.ts (body), training.controller.ts (query,
 *   header).
 *
 * Examples:
 *   GET  /api/training-estimate?datasetVersionId=dsv_dd2b…&preset=quick
 *   POST /api/training-jobs  { "datasetVersionId": "dsv_dd2b…",
 *          "preset": "quick" }   + header Idempotency-Key: 3f9c2a7e-…
 */
import { z } from 'zod';

export { StartTrainingRequest } from '@esg/shared';

export const EstimateQuery = z.object({
  datasetVersionId: z.string().min(1),
  preset: z.enum(['quick', 'standard']),
});

/**
 * Sent by the browser with every "Start training" click (a new one per
 * click). A double-click or a retry sends the same key -> the same job,
 * never two jobs.
 */
export const IdempotencyKey = z.string().min(8).max(100);
