/**
 * What: the chat URLs end to end, against the real database.
 * Needs: Postgres up; Ollama up for the "capital of France" test (the
 *   question is embedded for the search, but the model is never asked: the
 *   relevance gate stops it first).
 * Side effects: new org01 conversations with their messages.
 */
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.express.js';
import {
  as,
  ORG01_ADMIN,
  ORG01_ANALYST,
  ORG02_ADMIN,
} from '../../test/tokens.js';

const app = createApp();

async function newConversation(token: string): Promise<string> {
  const r = await request(app)
    .post('/api/conversations')
    .set(as(token))
    .send({});
  expect(r.body.modelVersion).toBe('base');
  return r.body.conversationId as string;
}
const askIn = (token: string, id: string, question: string) =>
  request(app)
    .post(`/api/conversations/${id}/messages`)
    .set(as(token))
    .send({ question });

describe('asking', () => {
  it('"hi" -> the fixed small-talk reply, no sources', async () => {
    const id = await newConversation(ORG01_ANALYST);
    const r = await askIn(ORG01_ANALYST, id, 'hi');
    expect(r.body).toMatchObject({
      status: 'needs_clarification',
      sources: [],
      modelVersion: 'base',
    });
    expect(r.body.requestId).toMatch(/^req_/);
  });

  it('off-topic -> not_found at the relevance gate', async () => {
    const id = await newConversation(ORG01_ANALYST);
    const r = await askIn(ORG01_ANALYST, id, 'What is the capital of France?');
    expect(r.body.status).toBe('not_found');
  }, 30_000);

  it("someone else's conversation -> 404, even in the same org", async () => {
    const id = await newConversation(ORG01_ANALYST);
    const admin = await askIn(ORG01_ADMIN, id, 'hi');
    const other = await askIn(ORG02_ADMIN, id, 'hi');
    expect([admin.status, other.status]).toEqual([404, 404]);
  });

  it('empty question -> 400; no token -> 401', async () => {
    const id = await newConversation(ORG01_ANALYST);
    expect((await askIn(ORG01_ANALYST, id, '')).status).toBe(400);
    const r = await request(app).post('/api/conversations').send({});
    expect(r.status).toBe(401);
  });
});

describe('feedback', () => {
  it('unknown message -> 404; rating must be 1 or -1', async () => {
    const h = as(ORG01_ANALYST);
    const unknown = await request(app)
      .post('/api/messages/m_nope/feedback')
      .set(h)
      .send({ rating: 1 });
    const bad = await request(app)
      .post('/api/messages/m_nope/feedback')
      .set(h)
      .send({ rating: 5 });
    expect([unknown.status, bad.status]).toEqual([404, 400]);
  });
});
