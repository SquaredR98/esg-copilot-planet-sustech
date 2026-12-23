/**
 * What: Studio → Models page (layout only). Lists every version with its
 *   test scores, shows one version's results next to the base model's,
 *   and lets an admin publish the one users chat with.
 * Route: /studio/models (admins only, see App.tsx).
 *
 * Top to bottom: versions table -> test results of the chosen version
 *   (the newest one with scores is chosen at first).
 */
import { useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ModelsCard } from './components/ModelsCard';
import { TestResultsCard } from './components/TestResultsCard';
import { useModels } from './hooks/use-models';

export default function ModelsPage() {
  const [picked, setPicked] = useState<string | null>(null);
  const models = useModels().data ?? [];
  const firstScored = models.find((m) => m.scores.overall != null)?.id;
  const selected = picked ?? firstScored ?? null;
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader
        title="Models"
        description={
          'Every trained version with its test scores. Publish the ' +
          'one your users should chat with, or roll back.'
        }
      />
      <ModelsCard selected={selected} onSelect={setPicked} />
      {selected && <TestResultsCard modelId={selected} />}
    </div>
  );
}
