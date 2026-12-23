/**
 * What: SQL for chat: published models, conversations, messages, feedback.
 * Called by: pick-model.service.ts, ask.service.ts, feedback.service.ts.
 * Calls: Drizzle.
 *
 * Example:
 *   findOwnConversation('c_865bdd5a92ee', analyst of org01)
 *     -> { id: 'c_865b…', modelVersionId: 'base', … }
 *   the same id for another user, even in org01 -> undefined
 *     (a conversation is private to the person who started it)
 */
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import type { ChatMsg } from '@esg/shared';
import {
  conversation,
  db,
  feedback,
  message,
  modelVersion,
} from '@esg/shared/db';
import type { Principal } from '../../common/principal.js';

/** Newest published model of these owners; own org's ones come first. */
export async function findPublishedModel(
  customerId: string,
  owners: string[],
  versionId?: string,
) {
  const [row] = await db()
    .select()
    .from(modelVersion)
    .where(
      and(
        inArray(modelVersion.customerId, owners),
        eq(modelVersion.status, 'published'),
        versionId ? eq(modelVersion.id, versionId) : undefined,
      ),
    )
    .orderBy(
      desc(sql`${modelVersion.customerId} = ${customerId}`),
      desc(modelVersion.publishedAt),
    )
    .limit(1);
  return row;
}

export async function insertConversation(p: Principal, modelId: string) {
  const [row] = await db()
    .insert(conversation)
    .values({
      userId: p.userId,
      customerId: p.customerId,
      modelVersionId: modelId,
    })
    .returning();
  return row!;
}

export async function findOwnConversation(id: string, p: Principal) {
  const [row] = await db()
    .select()
    .from(conversation)
    .where(
      and(
        eq(conversation.id, id),
        eq(conversation.customerId, p.customerId),
        eq(conversation.userId, p.userId),
      ),
    );
  return row;
}

/**
 * Earlier turns, oldest first, as chat messages for the prompt. A turn's
 * question and answer are saved in one insert, so they share created_at:
 * the second key puts the question first (found 23 Dec: without it,
 * Postgres sometimes returned the answer first).
 */
export async function listHistory(conversationId: string): Promise<ChatMsg[]> {
  const rows = await db()
    .select({ role: message.role, content: message.content })
    .from(message)
    .where(eq(message.conversationId, conversationId))
    .orderBy(
      asc(message.createdAt),
      sql`case when ${message.role} = 'user' then 0 else 1 end`,
    );
  return rows;
}

export type NewMessage = typeof message.$inferInsert;

/** Saves the rows in order; returns their ids (same order). */
export async function insertMessages(rows: NewMessage[]) {
  const saved = await db()
    .insert(message)
    .values(rows)
    .returning({ id: message.id });
  return saved.map((r) => r.id);
}

export async function findOwnMessage(id: string, customerId: string) {
  const [row] = await db()
    .select()
    .from(message)
    .where(and(eq(message.id, id), eq(message.customerId, customerId)));
  return row;
}

export async function insertFeedback(values: typeof feedback.$inferInsert) {
  await db().insert(feedback).values(values);
}
