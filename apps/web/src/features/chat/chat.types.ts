/**
 * What: one turn of the conversation on screen.
 * Used by: hooks/use-chat, ChatThread.
 *
 * Example: [{ role: 'user', text: 'How much diesel was used in backup
 *   generators?' }, { role: 'assistant', answer: { status: 'answered',
 *   answer: '41,500 litres [4]', sources: [ … ], … } }]
 * The answer's shape (ChatAnswer) is shared with the API:
 * packages/shared/src/schemas.ts.
 */
import type { ChatAnswer } from '@esg/shared/schemas';

export type { ChatAnswer };
export type Source = ChatAnswer['sources'][number];

/** A model version as GET /api/models lists it (fields chat uses). */
export interface ChatModel {
  id: string; // 'org01-esg-v3' or 'base'
  status: string;
  shared: boolean; // the shared base model
  scores: Record<string, number>; // overall: share of test questions right
}

export type Turn =
  { role: 'user'; text: string } | { role: 'assistant'; answer: ChatAnswer };
