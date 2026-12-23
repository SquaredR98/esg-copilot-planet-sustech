/**
 * What: card "3. Train": type a job id, watch its status and loss live.
 * Used by: TrainingPage.
 * Data: hooks/use-training-job.
 *
 * TODO (step 5): a Start button with the Quick / Standard estimate
 *   (real for org01: quick = 35 examples, ~0.01 h, $0).
 */
import { useState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useTrainingJob } from '../hooks/use-training-job';
import { JobStatusLine } from './JobStatusLine';
import { LossChart } from './LossChart';

export function TrainingJobCard() {
  const [jobId, setJobId] = useState('');
  const job = useTrainingJob(jobId);
  return (
    <Card>
      <CardHeader>
        <CardTitle>3. Train</CardTitle>
        <CardDescription>
          Pick Quick or Standard; you'll see the estimated time and cost before
          starting. TODO: start button (needs a dataset version).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Input
          placeholder="Training job id (tj_…)"
          value={jobId}
          onChange={(e) => setJobId(e.target.value.trim())}
          className="max-w-xs"
        />
        {job.data && (
          <>
            <JobStatusLine job={job.data} />
            <LossChart points={job.data.lossHistory} />
          </>
        )}
      </CardContent>
    </Card>
  );
}
