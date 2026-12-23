/**
 * What: what training a version would cost, shown before "Start".
 * Called by: training.controller.ts (GET /api/training-estimate).
 * Calls: data module (requireVersion), readiness.repository.ts,
 *   estimateTraining + PRESETS (shared, from presets.json).
 *
 * Example (org01 v3, preset quick), real reply:
 *   { trainable: 35, minimum: 10,
 *     estimate: { examples: 35, hours: 0.01, usd: 0 },
 *     settings: { lora_r: 8, lora_alpha: 16, epochs: 1, … },
 *     quota: { hours: 5, used: 0 } }
 *   preset standard: estimate { examples: 70, hours: 0.02 } (2 epochs)
 *
 * hours = examples x epochs / throughput (examples per second, a guess in
 * presets.json until real runs measure it).
 */
import { estimateTraining, PRESETS, type Preset } from '@esg/shared';
import { requireVersion } from '../data/index.js';
import { countTrainable, findQuota } from './readiness.repository.js';

/** Fewer than this and a LoRA run learns nothing useful. */
export const MIN_TRAIN_EXAMPLES = 10;

export async function getEstimate(
  customerId: string,
  versionId: string,
  preset: Preset,
) {
  const v = await requireVersion(versionId, customerId);
  const trainable = await countTrainable(v.id);
  return {
    trainable,
    minimum: MIN_TRAIN_EXAMPLES,
    estimate: estimateTraining(preset, trainable),
    settings: PRESETS[preset],
    quota: await findQuota(customerId),
  };
}
