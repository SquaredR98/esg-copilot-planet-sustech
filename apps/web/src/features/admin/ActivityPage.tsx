/**
 * What: the activity log page: who did what and when, newest first,
 *   "Load older" for more. Read only: the API has no way to change or
 *   delete an entry.
 * Used by: App.tsx at /admin/activity (admins only).
 * Uses: hooks/use-activity, ActivityTable. Entries are written by the
 *   API's modules/audit (recordEvent).
 */
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ActivityTable } from './components/ActivityTable';
import { useActivity } from './hooks/use-activity';

const NOTE = 'py-6 text-center text-sm text-muted-foreground';

export default function ActivityPage() {
  const log = useActivity();
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader
        title="Activity log"
        description={
          'Who did what and when. Entries ' +
          'are only ever added, never edited.'
        }
      />
      <Card>
        <CardContent>
          <ActivityTable entries={log.entries} />
          {log.isLoading && <p className={NOTE}>Loading…</p>}
          {log.error && (
            <p className="py-6 text-sm text-destructive">{log.error}</p>
          )}
          {log.isEmpty && <p className={NOTE}>No activity yet.</p>}
          {log.hasOlder && (
            <div className="flex justify-center pt-4">
              <Button
                variant="outline"
                onClick={log.loadOlder}
                disabled={log.isLoadingOlder}
              >
                Load older
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
