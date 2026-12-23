/**
 * What: READ-ONLY page of chat answers for the admin's "Answers" page:
 *   who asked, the question, and the saved trace of the answer (version,
 *   what search found, sources shown, removed sentences, code helpers,
 *   time taken).
 * Called by: answers.service.ts.
 * Calls: Drizzle (tables message, conversation, app_user).
 *
 * Example (real, 23 Dec 2026):
 *   listAnswers('org01', { limit: 1 }) -> [{ id: 'm_0a011ffd4f24',
 *     question: 'What is the India grid electricity factor for 2024 in
 *     our factor table?', status: 'answered', userEmail:
 *     'analyst@org01.test', trace: { modelVersion: 'org01-esg-v3',
 *     ms: …, sources: [ … ], … }, createdAt }]
 */
import { and, desc, eq, lt, sql } from 'drizzle-orm';
import { appUser, conversation, db, message } from '@esg/shared/db';
import type { AnswersQuery } from './admin.schemas.js';

// The user's question = the latest user message of the same conversation
// at or before the answer (both rows of a turn are saved together).
const question = sql<string>`(
  select q.content from message q
  where q.conversation_id = ${message.conversationId}
    and q.role = 'user' and q.created_at <= ${message.createdAt}
  order by q.created_at desc limit 1)`;

export function listAnswers(customerId: string, q: AnswersQuery) {
  return db()
    .select({
      id: message.id,
      createdAt: message.createdAt,
      status: message.status,
      question,
      userEmail: appUser.email,
      trace: message.trace,
    })
    .from(message)
    .innerJoin(conversation, eq(conversation.id, message.conversationId))
    .leftJoin(appUser, eq(appUser.id, conversation.userId))
    .where(
      and(
        eq(message.customerId, customerId),
        eq(message.role, 'assistant'),
        q.before ? lt(message.createdAt, new Date(q.before)) : undefined,
      ),
    )
    .orderBy(desc(message.createdAt))
    .limit(q.limit);
}
