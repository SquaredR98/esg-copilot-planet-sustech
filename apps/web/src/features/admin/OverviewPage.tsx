/**
 * What: the Admin overview page, layout only: number cards, questions per
 *   day, how questions ended. All numbers are the caller's organisation
 *   only (the API filters by the login token).
 * Used by: App.tsx at /admin/overview (admins only).
 * Uses: hooks/use-overview, OverviewStats, QuestionsPerDayChart,
 *   OutcomeBars. The numbers come from the API's
 *   modules/admin/overview.service.ts.
 */
import { PageHeader } from '@/components/layout/PageHeader';
import { OutcomeBars } from './components/OutcomeBars';
import { OverviewStats } from './components/OverviewStats';
import { QuestionsPerDayChart } from './components/QuestionsPerDayChart';
import { useOverview } from './hooks/use-overview';

export default function OverviewPage() {
  const q = useOverview();
  const d = q.data;
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader
        title="Overview"
        description={`Your organisation, last ${d?.days ?? 14} days.`}
      />
      {q.isError && (
        <p className="text-sm text-destructive">{q.error.message}</p>
      )}
      <OverviewStats d={d} />
      <div className="grid gap-4 lg:grid-cols-3">
        <QuestionsPerDayChart d={d} />
        <OutcomeBars d={d} />
      </div>
    </div>
  );
}
