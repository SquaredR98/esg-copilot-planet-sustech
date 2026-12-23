/**
 * What: Studio → Training page (layout only).
 * Route: /studio/training (admins only, see App.tsx).
 * Uses: hooks/use-training-jobs (the list; polls while the newest runs).
 *
 * Top to bottom: start card -> latest run (live) -> all runs.
 * Where things happen: every API call in training.api.ts; Start in
 *   components/StartTrainingCard.tsx; Cancel in TrainingJobCard.tsx; the
 *   GPU work in training/trainer/ (Python), which polls the job table.
 */
import { PageHeader } from '@/components/layout/PageHeader';
import { JobHistoryCard } from './components/JobHistoryCard';
import { StartTrainingCard } from './components/StartTrainingCard';
import { TrainingJobCard } from './components/TrainingJobCard';
import { useTrainingJobs } from './hooks/use-training-jobs';
import { isActive } from './training.labels';

export default function TrainingPage() {
  const jobs = useTrainingJobs().data ?? [];
  const latest = jobs[0];
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader
        title="Training"
        description={
          "Train your organisation's own version of the model on the " +
          'reviewed examples. Watch progress and loss live; cancel any time.'
        }
      />
      <StartTrainingCard hasActiveJob={isActive(latest?.status)} />
      {latest && <TrainingJobCard jobId={latest.id} />}
      {jobs.length > 0 && <JobHistoryCard jobs={jobs} />}
    </div>
  );
}
