/**
 * What: the time / cost estimate for training a version with a preset.
 *   Asks again when the preset changes.
 * Used by: StartTrainingCard.
 * Calls: training.api.ts (fetchEstimate).
 *
 * Example (real, org01 v11): useEstimate('dsv_0f53f56fbebe', 'quick')
 *   -> data { trainable: 71, estimate: { examples: 71, hours: 0.02, … } }
 *   useEstimate(undefined, 'quick') -> does not ask (no version yet)
 */
import { useQuery } from '@tanstack/react-query';
import { fetchEstimate } from '../training.api';
import type { Preset } from '../training.types';

export const useEstimate = (versionId: string | undefined, preset: Preset) =>
  useQuery({
    queryKey: ['training-estimate', versionId, preset],
    queryFn: () => fetchEstimate(versionId!, preset),
    enabled: !!versionId,
  });
