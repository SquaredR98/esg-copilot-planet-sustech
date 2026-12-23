/**
 * What: one line for a job: status badge, progress bar + %, GPU and cost.
 * Used by: TrainingJobCard.
 *
 * Examples: [Waiting for the GPU] ░░░░░░░░ 0% · waiting for GPU · $0.00
 *           [Cancelled] ░░░░░░░░ 0% · no GPU · $0.00 (cancelled while queued)
 *           [Training] ▓▓▓▓░░░░ 46% · NVIDIA GeForce RTX 3060 Ti · $0.00
 * (gpu = the name nvidia-smi gives on the trainer PC)
 */
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { STATUS_LABEL, STATUS_VARIANT } from '../training.labels';
import type { Job } from '../training.types';

export function JobStatusLine({ job }: { job: Job }) {
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <Badge variant={STATUS_VARIANT[job.status]}>
        {STATUS_LABEL[job.status]}
      </Badge>
      <Progress value={job.progress * 100} className="max-w-xs" />
      <span className="tabular-nums">{Math.round(job.progress * 100)}%</span>
      <span className="text-muted-foreground">
        {job.gpu ?? (job.status === 'queued' ? 'waiting for GPU' : 'no GPU')} ·
        ${job.costUsd.toFixed(2)}
      </span>
    </div>
  );
}
