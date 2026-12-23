/**
 * What: publish a model (chat starts using it) or roll back to an older
 *   one: the same action, since publishing retires whatever was live.
 * Called by: models.controller.ts (POST /api/models/:id/publish).
 * Calls: models.repository.ts, quality-gate.ts, audit.
 *
 * Example:
 *   publish(admin of org01, 'org01-esg-v1', {})
 *   -> { published: 'org01-esg-v1' }  (gate passed, or nothing published)
 *   -> HttpError 409 'quality_gate_failed' with both score sets, when the
 *      new one is worse; send overrideReason to publish anyway (the reason
 *      is kept on the model and in the activity log)
 *   'base' or another org's model -> 404 (only your own can be published)
 */
import { HttpError } from '../../common/http-error.js';
import type { Principal } from '../../common/principal.js';
import { recordEvent } from '../audit/index.js';
import * as models from './models.repository.js';
import { isWorse } from './quality-gate.js';

export async function publish(
  p: Principal,
  id: string,
  overrideReason: string | undefined,
) {
  const next = await models.findOwnModel(id, p.customerId);
  if (!next) throw new HttpError(404, 'not found');
  const current = await models.findPublished(p.customerId);
  if (current && isWorse(next.scores, current.scores) && !overrideReason)
    throw new HttpError(409, 'quality_gate_failed', undefined, {
      new: next.scores,
      current: current.scores,
    });

  await models.swapPublished(
    {
      id: next.id,
      publishedBy: p.userId,
      overrideReason: overrideReason ?? null,
    },
    current?.id,
  );
  await recordEvent({
    customerId: p.customerId,
    userId: p.userId,
    action: 'model.publish',
    target: next.id,
    detail: {
      previous: current?.id ?? null,
      overrideReason: overrideReason ?? null,
    },
  });
  return { published: next.id };
}
