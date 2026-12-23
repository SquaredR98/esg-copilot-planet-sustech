/**
 * What: chat when Ollama is down. The question can't be embedded, so
 *   search falls back to keywords in Postgres and the answer is the
 *   passages-only card. Ollama is not stopped: `search` is replaced by
 *   one that throws what the real one throws (LLMUnavailable from embed).
 * Needs: Postgres (test database, fixtures).
 */
import { LLMUnavailable } from '@esg/shared';
import { searchByWords } from '@esg/shared/db';
import { describe, expect, it, vi } from 'vitest';
import * as f from '../../../test/fixtures.js';
import { answerQuestion } from './answer-question.js';

const searchMock = vi.hoisted(() => vi.fn<() => Promise<never>>());
vi.mock('@esg/shared/db', async (original) => ({
  ...(await original<typeof import('@esg/shared/db')>()),
  search: searchMock,
}));

const analyst = {
  userId: f.USERS.org01Analyst.id,
  customerId: 'org01',
  role: 'analyst' as const,
  accessGroups: [...f.USERS.org01Analyst.accessGroups],
};
const ask = (question: string) =>
  answerQuestion({
    principal: analyst,
    question,
    history: [],
    modelName: 'not-called',
    modelVersion: 'base',
    requestId: 'req_test',
  });

describe('Ollama down', () => {
  it('keyword search -> passages-only answer, no model', async () => {
    searchMock.mockRejectedValue(new LLMUnavailable('fetch failed'));
    const r = await ask('What does the energy note say about diesel?');
    expect(r.status).toBe('partial');
    expect(r.answer).toMatch(/^The AI is unavailable right now/);
    expect(r.sources.map((s) => s.file)).toContain('energy-note.md');
  });

  it('keyword search keeps the access filter (no Finance memo)', async () => {
    const words = 'carbon budget diesel';
    const own = await searchByWords(analyst, words);
    const admin = await searchByWords(
      { ...analyst, accessGroups: ['all_staff', 'finance'] },
      words,
    );
    const texts = (hits: typeof own) => hits.map((h) => h.passage.text);
    expect(texts(own)).not.toContain(f.FINANCE_TEXT);
    expect(texts(admin)).toContain(f.FINANCE_TEXT);
  });

  it('any other search error is not hidden (500 as before)', async () => {
    searchMock.mockRejectedValue(new Error('database is down'));
    await expect(ask('What does the energy note say?')).rejects.toThrow(
      'database is down',
    );
  });
});
