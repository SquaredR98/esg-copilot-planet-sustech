/**
 * What: the last part of the trainer's printed output, folded away until
 *   opened. Shows why a run failed without opening a terminal.
 * Used by: TrainingJobCard.
 *
 * Example lines (real trainer output): 'trainer started; polling every 5s',
 *   'cancelled: stopped without saving the adapter'.
 */
import { ChevronRight } from 'lucide-react';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';

const TRIGGER = 'group flex items-center gap-1 text-sm font-medium';
const CHEVRON =
  'size-4 transition-transform group-data-[panel-open]:rotate-90';
const LOG_BOX =
  'mt-2 max-h-64 overflow-auto rounded-md bg-muted p-3 text-xs ' +
  'whitespace-pre-wrap';

export function JobLog({ logs, open }: { logs: string; open: boolean }) {
  if (!logs.trim()) return null;
  return (
    <Collapsible defaultOpen={open}>
      <CollapsibleTrigger className={TRIGGER}>
        <ChevronRight className={CHEVRON} />
        Trainer log (last part)
      </CollapsibleTrigger>
      <CollapsibleContent>
        <pre className={LOG_BOX}>
          {logs}
        </pre>
      </CollapsibleContent>
    </Collapsible>
  );
}
