/**
 * What: one line under the job id: status badge, progress bar, GPU and cost.
 * Used by: TrainingJobCard.
 *
 * Examples: [queued]  ░░░░░░░░░░ waiting for GPU · $0.00
 *           [running] ▓▓▓▓░░░░░░ NVIDIA GeForce RTX 3060 Ti · $0.00
 * (gpu = the name nvidia-smi gives on the trainer PC)
 */
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import type { Job } from '../training.types';

export function JobStatusLine({ job }: { job: Job }) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <Badge>{job.status}</Badge>
      <Progress value={job.progress * 100} className="max-w-sm" />
      <span className="text-muted-foreground">
        {job.gpu ?? 'waiting for GPU'} · ${job.costUsd.toFixed(2)}
      </span>
    </div>
  );
}
