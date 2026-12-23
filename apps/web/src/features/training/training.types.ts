/**
 * What: the reply of GET /api/training-jobs/:id (fields the page uses).
 *
 * Example (shape only: no job had run yet on 23 Dec 2026):
 *   { id: 'tj_…', status: 'running', progress: 0.4,
 *     lossHistory: [{ step: 10, loss: 2.1 }, { step: 20, loss: 1.7 }],
 *     gpu: null until the trainer picks it up, costUsd: 0 }
 * status: queued -> running -> done | failed | cancelled.
 */
export interface Job {
  id: string;
  status: string;
  progress: number;
  lossHistory: { step: number; loss: number }[];
  gpu: string | null;
  costUsd: number;
}
