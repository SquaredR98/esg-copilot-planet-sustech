/**
 * What: one example card: badges + buttons, the question, the body.
 * Used by: ExamplesPage.
 * Uses: ExampleActions, ExampleBody, EditExampleDialog.
 *
 * Example (real): [Question & answer] [uploaded] [approved]   Edit Remove
 *   "What was the total electricity consumed across both plants …?"
 *   <answer + quote, see ExampleBody>
 */
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { KIND_HELP, KIND_LABEL } from '../examples.labels';
import type { Example } from '../examples.types';
import { EditExampleDialog } from './EditExampleDialog';
import { ExampleActions } from './ExampleActions';
import { ExampleBody } from './ExampleBody';

export function ExampleItem({ e }: { e: Example }) {
  const [isEditing, setIsEditing] = useState(false);
  return (
    <div
      className={cn(
        'space-y-2 rounded-lg border bg-card p-4',
        e.status === 'removed' && 'opacity-60',
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary" title={KIND_HELP[e.kind]}>
          {KIND_LABEL[e.kind]}
        </Badge>
        {e.origin === 'uploaded' && <Badge variant="outline">uploaded</Badge>}
        {e.split === 'test' && <Badge variant="outline">test</Badge>}
        {e.status === 'approved' && <Badge>approved</Badge>}
        {e.status === 'removed' && <Badge variant="destructive">removed</Badge>}
        <ExampleActions e={e} onEdit={() => setIsEditing(true)} />
      </div>
      <p className="font-medium">{e.question}</p>
      <ExampleBody e={e} />
      {isEditing && (
        <EditExampleDialog e={e} onClose={() => setIsEditing(false)} />
      )}
    </div>
  );
}
