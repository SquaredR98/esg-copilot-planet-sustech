/**
 * What: what a run will cost before it starts: examples, time, money,
 *   GPU hours left this month, and the preset's main settings.
 * Used by: StartTrainingCard.
 *
 * Example (real, org01 v11, standard):
 *   142 example passes (71 × 2) · about 3 min · $0.00 · 5 of 5 GPU h left
 *   LoRA rank 16 · learning rate 0.0001 · 2 passes
 */
import { formatHours } from '../training.labels';
import type { Estimate } from '../training.types';

export function EstimateSummary({ e }: { e: Estimate }) {
  const { examples, hours, usd } = e.estimate;
  const { lora_r, learning_rate, epochs } = e.settings;
  const left = Math.max(0, e.quota.hours - e.quota.used);
  return (
    <div className="space-y-1 text-sm">
      <div>
        <b>{examples}</b> example passes ({e.trainable} × {epochs}) ·{' '}
        {formatHours(hours)} · ${usd.toFixed(2)} ·{' '}
        {Math.round(left * 10) / 10} of {e.quota.hours} GPU h left
      </div>
      <div className="text-muted-foreground">
        LoRA rank {lora_r} · learning rate {learning_rate} · {epochs}{' '}
        {epochs === 1 ? 'pass' : 'passes'}
      </div>
    </div>
  );
}
