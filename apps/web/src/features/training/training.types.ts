/**
 * What: the shapes of the training API replies (fields the page uses).
 *
 * Examples (real, org01 v11, 23 Dec):
 *   Estimate (quick): { trainable: 71, minimum: 10,
 *     estimate: { examples: 71, hours: 0.02, usd: 0 },
 *     settings: { lora_r: 8, learning_rate: 0.0002, epochs: 1, … },
 *     quota: { hours: 5, used: 0 } }
 *   (standard: examples 142 = 71 × 2 epochs, hours 0.05, lora_r 16)
 *   JobSummary: one row of GET /api/training-jobs, e.g.
 *     { id: 'tj_…', status: 'succeeded', preset: 'quick', version: 3,
 *       model: 'org01-esg-v1', costUsd: 0, … }
 *   Job: GET /api/training-jobs/:id: the row + lossHistory + log tail.
 */
export type Preset = 'quick' | 'standard';
export type JobStatus =
  | 'queued'
  | 'running'
  | 'succeeded'
  | 'failed'
  | 'cancelled';

export interface Estimate {
  trainable: number;
  minimum: number;
  estimate: { examples: number; hours: number; usd: number };
  settings: { lora_r: number; learning_rate: number; epochs: number };
  quota: { hours: number; used: number };
}

export interface JobSummary {
  id: string;
  status: JobStatus;
  preset: Preset;
  progress: number;
  costUsd: number;
  gpu: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  version: number;
  model: string | null;
}

export interface Job extends Omit<JobSummary, 'version' | 'model'> {
  lossHistory: { step: number; loss: number }[];
  logs: string;
}
