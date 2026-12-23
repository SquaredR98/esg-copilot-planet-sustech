/**
 * What: card "Latest run": the newest job, live (status, progress, loss
 *   chart, times, log) with Cancel while it is queued or running.
 * Used by: TrainingPage (jobId = the newest job in the list).
 * Data: hooks/use-training-job (polls every 3 s while active),
 *   hooks/use-cancel-job.
 *
 * After a run finishes the model is on the Models page, where it is
 *   tested against the current one and published.
 */
import { Square } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useCancelJob } from '../hooks/use-cancel-job';
import { useTrainingJob } from '../hooks/use-training-job';
import { formatDuration, formatWhen, isActive } from '../training.labels';
import { JobLog } from './JobLog';
import { JobStatusLine } from './JobStatusLine';
import { LossChart } from './LossChart';

export function TrainingJobCard({ jobId }: { jobId: string }) {
  const job = useTrainingJob(jobId).data;
  const cancel = useCancelJob();
  if (!job) return null;
  const active = isActive(job.status);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Latest run</CardTitle>
        <CardDescription>
          {job.preset === 'quick' ? 'Quick' : 'Standard'} · queued{' '}
          {formatWhen(job.createdAt)} · ran{' '}
          {formatDuration(job.startedAt, job.finishedAt)}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <JobStatusLine job={job} />
          {active && (
            <Button
              variant="outline"
              size="sm"
              disabled={cancel.isPending}
              onClick={() => cancel.mutate(job.id)}
            >
              <Square /> Cancel
            </Button>
          )}
        </div>
        {job.lossHistory.length > 0 ? (
          <LossChart points={job.lossHistory} />
        ) : (
          <p className="text-sm text-muted-foreground">
            The loss chart appears after the first training steps.
          </p>
        )}
        {job.status === 'succeeded' && (
          <p className="text-sm">
            Done. Test and publish the new model on the{' '}
            <Link to="/studio/models" className="underline">
              Models page
            </Link>
            .
          </p>
        )}
        <JobLog logs={job.logs} open={job.status === 'failed'} />
      </CardContent>
    </Card>
  );
}
