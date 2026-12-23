/**
 * What: the SQL of the chat module that answers depend on.
 * Needs: Postgres (test database).
 */
import { describe, expect, it } from 'vitest';
import * as f from '../../test/fixtures.js';
import * as chatDb from './chat.repository.js';

const analyst = {
  userId: f.USERS.org01Analyst.id,
  customerId: 'org01',
  role: 'analyst' as const,
  accessGroups: [...f.USERS.org01Analyst.accessGroups],
};

describe('listHistory', () => {
  // A turn's two rows share created_at (one insert). On 23 Dec, 3 of 18
  // live conversations came back answer-first from ORDER BY created_at
  // alone. Inserting answer-first here reproduces that physical order.
  it("a turn's question comes first (both rows: same created_at)", async () => {
    const c = await chatDb.insertConversation(analyst, 'base');
    const common = { conversationId: c.id, customerId: 'org01' };
    for (let turn = 1; turn <= 2; turn++)
      await chatDb.insertMessages([
        { ...common, role: 'assistant', content: `answer ${turn}` },
        { ...common, role: 'user', content: `question ${turn}` },
      ]);
    const history = await chatDb.listHistory(c.id);
    expect(history.map((m) => m.content)).toEqual([
      'question 1',
      'answer 1',
      'question 2',
      'answer 2',
    ]);
  });
});
