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

export type Turn =
  { role: 'user'; text: string } | { role: 'assistant'; answer: ChatAnswer };
