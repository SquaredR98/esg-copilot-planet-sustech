/**
 * What: two choice buttons, Quick and Standard (see training.labels.ts).
 * Used by: StartTrainingCard.
 *
 * Example: value 'quick' -> the Quick box is highlighted; clicking Standard
 *   -> onChange('standard'), and the estimate below reloads for it.
 */
import { cn } from '@/lib/utils';
import { PRESETS } from '../training.labels';
import type { Preset } from '../training.types';

export function PresetPicker(props: {
  value: Preset;
  onChange: (p: Preset) => void;
}) {
  return (
    <div role="radiogroup" className="grid gap-3 sm:grid-cols-2">
      {PRESETS.map((p) => (
        <button
          key={p.id}
          type="button"
          role="radio"
          aria-checked={props.value === p.id}
          onClick={() => props.onChange(p.id)}
          className={cn(
            'rounded-lg border p-3 text-left text-sm transition-colors',
            props.value === p.id
              ? 'border-primary bg-primary/5'
              : 'hover:bg-muted',
          )}
        >
          <div className="font-medium">{p.title}</div>
          <div className="text-muted-foreground">{p.hint}</div>
        </button>
      ))}
    </div>
  );
}
