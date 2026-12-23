/**
 * What: the side panel for ONE answer: version used, time taken, request
 *   id, the question and answer, the checks performed, what search found,
 *   the sources shown, removed sentences and code calculations.
 * Used by: AnswersPage. Uses: AnswerSources, checksOf (admin.labels).
 *
 * Example (real): org01-esg-v3 · 1.6 s · req_… · 'How long are evidence
 *   files kept?' -> checks: Searched: 6 passages, …; 1 of 1 quotes found
 *   word for word in the file.
 */
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { checksOf, formatMs } from '../admin.labels';
import type { AnswerRow } from '../admin.types';
import { AnswerSources } from './AnswerSources';

const H = 'text-sm font-medium';

interface Props {
  answer: AnswerRow | null;
  onClose: () => void;
}

export function AnswerDetails({ answer, onClose }: Props) {
  const t = answer?.trace;
  return (
    <Sheet open={!!answer} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>{answer?.question ?? 'Answer'}</SheetTitle>
          <SheetDescription>
            {t
              ? `${t.modelVersion} · ${formatMs(t.ms)} · ${t.requestId}`
              : 'No details were saved for this answer.'}
          </SheetDescription>
        </SheetHeader>
        {t && (
          <div className="space-y-5 px-4 pb-6">
            <p className="text-sm whitespace-pre-wrap">{t.answer}</p>
            <section className="space-y-1">
              <h3 className={H}>Checks performed</h3>
              <ul className="list-disc pl-5 text-sm">
                {checksOf(t).map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </section>
            <AnswerSources trace={t} />
            {!!t.removedStatements?.length && (
              <section className="space-y-1">
                <h3 className={H}>Removed (no source backs them)</h3>
                <ul className="list-disc pl-5 text-xs">
                  {t.removedStatements.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </section>
            )}
            {t.helperCalls.map((h) => (
              <section key={h.name} className="space-y-1">
                <h3 className={H}>Code: {h.name}</h3>
                <pre className="overflow-x-auto rounded bg-muted p-2 text-xs">
                  {JSON.stringify(
                    { inputs: h.inputs, output: h.output },
                    null,
                    2,
                  )}
                </pre>
              </section>
            ))}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
