/**
 * Admin dashboard: usage numbers and the activity log. Every query is filtered
 * by the customer in the token, so one organisation never sees another's.
 */
import { and, desc, eq, gte, lt, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import {
  appUser,
  auditLog,
  db,
  feedback,
  message,
  modelVersion,
  trainingJob,
} from '@esg/shared/db';

const DAYS = 14;

export const adminRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    '/api/admin/overview',
    {
      onRequest: app.requireAdmin,
      schema: { tags: ['admin'], summary: `Usage for the last ${DAYS} days` },
    },
    async (req) => {
      const cid = req.principal.customerId;
      const since = new Date(Date.now() - DAYS * 24 * 3600 * 1000);
      const answers = and(
        eq(message.customerId, cid),
        eq(message.role, 'assistant'),
        gte(message.createdAt, since),
      );

      // One row per day: how many answers, and how long they took.
      const perDay = await db()
        .select({
          day: sql<string>`to_char(date_trunc('day', ${message.createdAt}),
            'YYYY-MM-DD')`,
          questions: sql<number>`count(*)::int`,
          avgMs: sql<number>`coalesce(avg((${message.trace}->>'ms')::int),
            0)::int`,
        })
        .from(message)
        .where(answers)
        .groupBy(sql`1`)
        .orderBy(sql`1`);

      const byStatus = await db()
        .select({
          status: message.status,
          n: sql<number>`count(*)::int`,
        })
        .from(message)
        .where(answers)
        .groupBy(message.status);

      // p95 = 95% of answers were at least this fast.
      const [lat] = await db()
        .select({
          p50: sql<number>`coalesce(percentile_cont(0.5) within group
            (order by (${message.trace}->>'ms')::int), 0)::int`,
          p95: sql<number>`coalesce(percentile_cont(0.95) within group
            (order by (${message.trace}->>'ms')::int), 0)::int`,
        })
        .from(message)
        .where(answers);

      const [fb] = await db()
        .select({
          up: sql<number>`count(*) filter
            (where ${feedback.rating} > 0)::int`,
          down: sql<number>`count(*) filter
            (where ${feedback.rating} < 0)::int`,
        })
        .from(feedback)
        .where(
          and(eq(feedback.customerId, cid), gte(feedback.createdAt, since)),
        );

      const [jobs] = await db()
        .select({
          total: sql<number>`count(*)::int`,
          running: sql<number>`count(*) filter
            (where ${trainingJob.status} in ('queued','running'))::int`,
          costUsd: sql<number>`coalesce(sum(${trainingJob.costUsd}), 0)`,
        })
        .from(trainingJob)
        .where(eq(trainingJob.customerId, cid));

      const [live] = await db()
        .select({ id: modelVersion.id })
        .from(modelVersion)
        .where(
          and(
            eq(modelVersion.customerId, cid),
            eq(modelVersion.status, 'published'),
          ),
        )
        .orderBy(desc(modelVersion.publishedAt))
        .limit(1);

      const total = byStatus.reduce((s, r) => s + r.n, 0);
      return {
        days: DAYS,
        perDay,
        byStatus: byStatus.map((r) => ({
          status: r.status ?? 'unknown',
          n: r.n,
        })),
        totalQuestions: total,
        latencyMs: lat ?? { p50: 0, p95: 0 },
        feedback: fb ?? { up: 0, down: 0 },
        training: jobs ?? { total: 0, running: 0, costUsd: 0 },
        liveModel: live?.id ?? null,
      };
    },
  );

  app.get(
    '/api/admin/activity',
    {
      onRequest: app.requireAdmin,
      schema: {
        tags: ['admin'],
        summary: 'Activity log, newest first (read only)',
        querystring: z.object({
          before: z.coerce.number().int().positive().optional(),
          limit: z.coerce.number().int().min(1).max(100).default(50),
        }),
      },
    },
    async (req) => {
      const { before, limit } = req.query;
      const rows = await db()
        .select({
          id: auditLog.id,
          action: auditLog.action,
          target: auditLog.target,
          detail: auditLog.detail,
          createdAt: auditLog.createdAt,
          userEmail: appUser.email,
        })
        .from(auditLog)
        .leftJoin(appUser, eq(appUser.id, auditLog.userId))
        .where(
          and(
            eq(auditLog.customerId, req.principal.customerId),
            before ? lt(auditLog.id, before) : undefined,
          ),
        )
        .orderBy(desc(auditLog.id))
        .limit(limit);
      // `before` = the id to ask for the next page with.
      return { rows, next: rows.length === limit ? rows.at(-1)!.id : null };
    },
  );
};
