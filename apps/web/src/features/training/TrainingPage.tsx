/**
 * What: Studio → Training page (layout only).
 * Route: /studio/training (admins only, see App.tsx).
 */
import { PageHeader } from '@/components/layout/PageHeader';
import { TrainingJobCard } from './components/TrainingJobCard';

export default function TrainingPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader
        title="Training"
        description={
          "Train your organisation's own version of the model on the " +
          'reviewed examples. Watch progress and loss live; cancel any time.'
        }
      />
      <TrainingJobCard />
    </div>
  );
}
