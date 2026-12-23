/**
 * What: Admin > Answers, layout only: every chat answer of the
 *   organisation, newest first; a row opens its details (version used,
 *   sources found, checks performed, time taken).
 * Used by: App.tsx at /admin/answers (admins).
 * Uses: hooks/use-answers, AnswersTable, AnswerDetails.
 */
import { useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { AnswerRow } from './admin.types';
import { AnswerDetails } from './components/AnswerDetails';
import { AnswersTable } from './components/AnswersTable';
import { useAnswers } from './hooks/use-answers';

const NOTE = 'py-6 text-center text-sm text-muted-foreground';

export default function AnswersPage() {
  const list = useAnswers();
  const [open, setOpen] = useState<AnswerRow | null>(null);
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader
        title="Answers"
        description="Every chat answer. Open one to see how it was made."
      />
      <Card>
        <CardContent>
          <AnswersTable answers={list.answers} onOpen={setOpen} />
          {list.isLoading && <p className={NOTE}>Loading…</p>}
          {list.error && (
            <p className="py-6 text-sm text-destructive">{list.error}</p>
          )}
          {list.isEmpty && <p className={NOTE}>No answers yet.</p>}
          {list.hasOlder && (
            <div className="flex justify-center pt-4">
              <Button
                variant="outline"
                onClick={list.loadOlder}
                disabled={list.isLoadingOlder}
              >
                Load older
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
      <AnswerDetails answer={open} onClose={() => setOpen(null)} />
    </div>
  );
}
