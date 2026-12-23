/**
 * What: the five number cards: all, to review, approved, removed,
 *   train / test.
 * Used by: ExamplesPage.
 *
 * Example (org01 v3, real): 40 | 39 | 1 | 0 | 35 / 5
 */
import { StatCard } from '@/components/layout/StatCard';
import { countForTraining, countWhere } from '../example-counts';
import type { ExampleGroup } from '../examples.types';

export function ExampleStats({ groups }: { groups: ExampleGroup[] }) {
  const withStatus = (s: string) => countWhere(groups, (g) => g.status === s);
  const train = countForTraining(groups, 'train');
  const test = countForTraining(groups, 'test');
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <StatCard label="Examples" value={countWhere(groups, () => true)} />
      <StatCard label="To review" value={withStatus('kept')} />
      <StatCard label="Approved" value={withStatus('approved')} />
      <StatCard
        label="Removed"
        value={withStatus('removed')}
        hint="Not used for training"
      />
      <StatCard
        label="Train / test"
        value={`${train} / ${test}`}
        hint="Test examples are never trained on"
      />
    </div>
  );
}
