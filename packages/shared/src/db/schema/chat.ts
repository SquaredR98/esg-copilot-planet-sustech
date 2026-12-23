/**
 * What: conversations, their messages, the sources each answer cited,
 *   and thumbs up / down.
 *
 * Example (real, 23 Dec): conversation c_… (org01, model 'base') ->
 *   message (user) asking about diesel used -> message (assistant), status
 *   'answered', content '… 41,500 litres [4]', trace { request id,
 *   timings, … } -> answer_source (source 4, its quote, checked true).
 */
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
} from 'drizzle-orm/pg-core';
import { createdAt, id } from './columns.js';

export const conversation = pgTable(
  'conversation',
  {
    id: text('id').primaryKey().$defaultFn(id('c')),
    userId: text('user_id').notNull(),
    customerId: text('customer_id').notNull(),
    modelVersionId: text('model_version_id').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.customerId, t.userId)],
);

export const message = pgTable(
  'message',
  {
    id: text('id').primaryKey().$defaultFn(id('m')),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversation.id),
    customerId: text('customer_id').notNull(),
    role: text('role', { enum: ['user', 'assistant'] }).notNull(),
    content: text('content').notNull(),
    status: text('status'),
    /**
     * request id, model version, sources found, checks, helper calls, timings
     */
    trace: jsonb('trace')
      .$type<Record<string, unknown>>()
      .default({})
      .notNull(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.conversationId)],
);

export const answerSource = pgTable(
  'answer_source',
  {
    messageId: text('message_id')
      .notNull()
      .references(() => message.id),
    sourceNo: integer('source_no').notNull(),
    passageId: text('passage_id').notNull(),
    quote: text('quote').notNull(),
    checked: boolean('checked').default(false).notNull(),
  },
  (t) => [primaryKey({ columns: [t.messageId, t.sourceNo] })],
);

export const feedback = pgTable('feedback', {
  id: text('id').primaryKey().$defaultFn(id('fb')),
  messageId: text('message_id')
    .notNull()
    .references(() => message.id),
  userId: text('user_id').notNull(),
  customerId: text('customer_id').notNull(),
  rating: integer('rating').notNull(), // +1 / -1
  reason: text('reason'),
  usedForTraining: boolean('used_for_training').default(false).notNull(),
  createdAt: createdAt(),
});
