/**
 * What: the shapes the Admin pages get from the API.
 * Used by: everything in features/admin.
 *
 * Example (org01, real 23 Dec 2026 ~10:40): GET /api/admin/overview ->
 *   { days: 14, perDay: [{ day: '2026-12-22', questions: 4, avgMs: 8322 },
 *     { day: '2026-12-23', questions: 14, avgMs: 1245 }],
 *     byStatus: [{ status: 'answered', n: 5 }, …], totalQuestions: 18,
 *     latencyMs: { p50: 312, p95: 14711 }, feedback: { up: 0, down: 0 },
 *     training: { total: 0, running: 0, costUsd: 0 }, liveModel: null }
 */
import type { ChatAnswer } from '@esg/shared/schemas';

export type Overview = {
  days: number;
  perDay: { day: string; questions: number; avgMs: number }[];
  byStatus: { status: string; n: number }[];
  totalQuestions: number;
  latencyMs: { p50: number; p95: number };
  feedback: { up: number; down: number };
  training: { total: number; running: number; costUsd: number };
  liveModel: string | null; // null = the shared base model
};

/** One activity log entry, e.g. { id: 210, action: 'example.edit',
 *  target: 'ex_b65cdd60087f', userEmail: 'admin@org01.test', … } */
export type ActivityEntry = {
  id: number;
  userEmail: string | null;
  action: string;
  target: string | null;
  detail: Record<string, unknown>;
  createdAt: string;
};

/** next = the id to ask ?before= for the older page; null = no more */
export type ActivityPage = { rows: ActivityEntry[]; next: number | null };

/** The saved trace of one answer: the reply + time taken (ms). */
export type AnswerTrace = ChatAnswer & { ms: number };

export type AnswerRow = {
  id: string; // 'm_…'
  createdAt: string;
  status: string | null;
  question: string | null;
  userEmail: string | null;
  trace: AnswerTrace | null;
};

export type AnswersPage = { rows: AnswerRow[]; next: string | null };
