/**
 * What: the controls of GenerateCard: how many, include the library,
 *   Generate button.
 * Used by: GenerateCard.
 *
 * Example: choose "40 (about 30 s)", keep the library ticked, click
 *   Generate -> onStart({ count: 40, includeLibrary: true }).
 */
import { Loader2, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';

export function GenerateForm(props: {
  isRunning: boolean;
  isReady: boolean;
  onStart: (body: { count: number; includeLibrary: boolean }) => void;
}) {
  const [count, setCount] = useState(40);
  const [includeLibrary, setIncludeLibrary] = useState(true);
  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="space-y-1">
        <Label htmlFor="count">How many</Label>
        <select
          id="count"
          className="h-8 rounded-md border bg-background px-2 text-sm"
          value={count}
          onChange={(e) => setCount(Number(e.target.value))}
        >
          <option value={20}>20 (about 15 s)</option>
          <option value={40}>40 (about 30 s)</option>
          <option value={80}>80 (about 1 min)</option>
        </select>
      </div>
      <label className="flex h-8 items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={includeLibrary}
          onChange={(e) => setIncludeLibrary(e.target.checked)}
        />
        Also use the shared ESG library
      </label>
      <Button
        onClick={() => props.onStart({ count, includeLibrary })}
        disabled={props.isRunning || !props.isReady}
      >
        {props.isRunning ? <Loader2 className="animate-spin" /> : <Sparkles />}
        {props.isRunning ? 'Generating…' : 'Generate'}
      </Button>
      {!props.isReady && (
        <span className="text-sm text-muted-foreground">
          Waiting for files to be read.
        </span>
      )}
    </div>
  );
}
