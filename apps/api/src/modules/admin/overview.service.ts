/**
 * What: the Admin overview: usage of the last 14 days in one reply.
 * Called by: admin.controller.ts (GET /api/admin/overview).
 * Calls: usage.repository.ts, models-summary.repository.ts.
 *
 * Example (org01, real 23 Dec 2026):
 *   getOverview('org01') -> { days: 14,
 *     perDay: [{ day: '2026-12-22', questions: 4, avgMs: 8322 }, …],
 *     byStatus: [{ status: 'answered', n: 5 }, …], totalQuestions: 18,
 *     latencyMs: { p50: 312, p95: 14711 }, feedback: { up: 0, down: 0 },
 *     training: { total: 0, running: 0, costUsd: 0 }, liveModel: null }
 */
import * as models from './models-summary.repository.js';
import * as usage from './usage.repository.js';

const DAYS = 14;
const DAY_MS = 24 * 3600 * 1000;

export async function getOverview(customerId: string) {
  const since = new Date(Date.now() - DAYS * DAY_MS);
  const [perDay, byStatus, latencyMs, feedback, training, liveModel] =
    await Promise.all([
      usage.answersPerDay(customerId, since),
      usage.answersByStatus(customerId, since),
      usage.answerLatency(customerId, since),
      usage.feedbackCounts(customerId, since),
      models.trainingSummary(customerId),
      models.liveModelId(customerId),
    ]);
  return {
    days: DAYS,
    perDay,
    byStatus: byStatus.map((r) => ({ status: r.status ?? 'unknown', n: r.n })),
    totalQuestions: byStatus.reduce((sum, r) => sum + r.n, 0),
    latencyMs,
    feedback,
    training,
    liveModel,
  };
}
