/**
 * What: READ-ONLY usage numbers for the Admin overview: answers per day,
 *   by status, speed, feedback.
 * Called by: overview.service.ts.
 * Calls: Drizzle (tables message, feedback).
 *
 * Why admin reads other modules' tables directly: reporting needs
 * counts across chat, feedback and training; going through each module
 * would add code without adding safety. These functions never write.
 *
 * Example (org01, last 14 days, real 23 Dec 2026):
 *   answersPerDay('org01', since) -> [{ day: '2026-12-22', questions: 4,
 *     avgMs: 8322 }, { day: '2026-12-23', questions: 14, avgMs: 1245 }]
 *   answersByStatus -> [{ status: 'answered', n: 5 },
 *     { status: 'needs_clarification', n: 4 }, { status: 'not_found', n: 9 }]
 *   answerLatency -> { p50: 312, p95: 14711 }  (ms; p95 = 95% were faster)
 */
import { and, eq, gte, sql } from 'drizzle-orm';
import { db, feedback, message } from '@esg/shared/db';

/** The assistant's answers of one org since a date. */
function answersOf(customerId: string, since: Date) {
  return and(
    eq(message.customerId, customerId),
    eq(message.role, 'assistant'),
    gte(message.createdAt, since),
  );
}
const ms = sql`(${message.trace}->>'ms')::int`;

export function answersPerDay(customerId: string, since: Date) {
  return db()
    .select({
      day: sql<string>`to_char(date_trunc('day', ${message.createdAt}),
        'YYYY-MM-DD')`,
      questions: sql<number>`count(*)::int`,
      avgMs: sql<number>`coalesce(avg(${ms}), 0)::int`,
    })
    .from(message)
    .where(answersOf(customerId, since))
    .groupBy(sql`1`)
    .orderBy(sql`1`);
}

export function answersByStatus(customerId: string, since: Date) {
  return db()
    .select({ status: message.status, n: sql<number>`count(*)::int` })
    .from(message)
    .where(answersOf(customerId, since))
    .groupBy(message.status);
}

export async function answerLatency(customerId: string, since: Date) {
  const [row] = await db()
    .select({
      p50: sql<number>`coalesce(percentile_cont(0.5) within group
        (order by ${ms}), 0)::int`,
      p95: sql<number>`coalesce(percentile_cont(0.95) within group
        (order by ${ms}), 0)::int`,
    })
    .from(message)
    .where(answersOf(customerId, since));
  return row ?? { p50: 0, p95: 0 };
}

export async function feedbackCounts(customerId: string, since: Date) {
  const [row] = await db()
    .select({
      up: sql<number>`count(*) filter (where ${feedback.rating} > 0)::int`,
      down: sql<number>`count(*) filter (where ${feedback.rating} < 0)::int`,
    })
    .from(feedback)
    .where(
      and(eq(feedback.customerId, customerId), gte(feedback.createdAt, since)),
    );
  return row ?? { up: 0, down: 0 };
}
