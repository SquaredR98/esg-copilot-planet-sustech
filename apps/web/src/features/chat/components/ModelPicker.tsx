/**
 * What: the "Model" dropdown above the chat: which published version
 *   answers. Each option shows its test score. Picking one starts a new
 *   conversation (a conversation keeps one model).
 * Used by: ChatPage.
 *
 * Example (org01): [org01-esg-v3 · 90%] [base (shared) · 82%]
 */
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { ChatModel } from '../chat.types';

interface Props {
  models: ChatModel[];
  value?: string;
  onChange: (id: string) => void;
}

const labelOf = (m: ChatModel) => {
  const score = m.scores.overall;
  const pct = score == null ? '' : ` · ${Math.round(score * 100)}%`;
  return `${m.id}${m.shared ? ' (shared)' : ''}${pct}`;
};

export function ModelPicker({ models, value, onChange }: Props) {
  if (models.length < 2) return null; // nothing to choose
  return (
    <Select
      value={value ?? null}
      onValueChange={(v) => v && onChange(String(v))}
    >
      <SelectTrigger size="sm" aria-label="Model">
        <SelectValue placeholder="Model" />
      </SelectTrigger>
      <SelectContent>
        {models.map((m) => (
          <SelectItem key={m.id} value={m.id}>
            {labelOf(m)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
