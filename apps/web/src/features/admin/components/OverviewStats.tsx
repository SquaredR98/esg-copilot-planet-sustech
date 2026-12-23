/**
 * What: the seven number cards of the Admin overview.
 * Used by: OverviewPage.
 *
 * Example (org01, real 23 Dec ~10:40): Questions 18 (2 active days) |
 *   Not-found rate 50% | p50 / p95 312 ms / 14.7 s | 👍 0 · 👎 0 |
 *   Live model "Base model" | Training jobs 0 | Training cost $0.00
 * undefined = still loading: the card shows a skeleton.
 */
import { StatCard } from '@/components/layout/StatCard';
import { formatMs, formatPercent } from '../admin.labels';
import type { Overview } from '../admin.types';

export function OverviewStats({ d }: { d: Overview | undefined }) {
  const notFound = d?.byStatus.find((s) => s.status === 'not_found')?.n ?? 0;
  const latency =
    d && `${formatMs(d.latencyMs.p50)} / ${formatMs(d.latencyMs.p95)}`;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard
        label="Questions"
        value={d?.totalQuestions}
        hint={d ? `${d.perDay.length} active days` : undefined}
      />
      <StatCard
        label="Not-found rate"
        value={d ? formatPercent(notFound, d.totalQuestions) : undefined}
        hint="Lower is better, unless the data truly lacks it"
      />
      <StatCard
        label="Response time p50 / p95"
        value={latency || ''}
        hint="Half / 95% of answers were this fast"
      />
      <StatCard
        label="Feedback"
        value={d ? `👍 ${d.feedback.up} · 👎 ${d.feedback.down}` : ''}
        hint="Thumbs on answers"
      />
      <StatCard
        label="Live model"
        value={d ? (d.liveModel ?? 'Base model') : undefined}
        hint="What your users chat with"
      />
      <StatCard
        label="Training jobs"
        value={d?.training.total}
        hint={d ? `${d.training.running} queued or running` : undefined}
      />
      <StatCard
        label="Training cost"
        value={d ? `$${d.training.costUsd.toFixed(2)}` : undefined}
        hint="GPU time, all jobs"
      />
    </div>
  );
}
