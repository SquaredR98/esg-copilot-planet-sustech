/**
 * What: Studio → Models page (layout only). Lists every trained version with
 *   its test score and lets an admin publish the one users chat with.
 * Route: /studio/models (admins only, see App.tsx).
 */
import { PageHeader } from '@/components/layout/PageHeader';
import { ModelsCard } from './components/ModelsCard';

export default function ModelsPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader
        title="Models"
        description={
          'Every trained version with its test scores. Publish the ' +
          'one your users should chat with, or roll back.'
        }
      />
      <ModelsCard />
    </div>
  );
}
