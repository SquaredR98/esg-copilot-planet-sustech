/**
 * What: POST /api/versions/:versionId/examples/upload end to end, against
 *   the test database. Uses its own version (test/seed-pairs.ts) holding
 *   the energy note (all_staff) and the finance memo (finance only).
 */
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { datasetVersion, db, trainingExample } from '@esg/shared/db';
import { createApp } from '../../app.js';
import {
  FINANCE_TEXT,
  NOTE_QUOTE,
  PAIRS_VERSION as V,
} from '../../test/fixtures.js';
import {
  as,
  ORG01_ADMIN,
  ORG01_ANALYST,
  ORG02_ADMIN,
} from '../../test/tokens.js';

const app = createApp();
const url = `/api/versions/${V}/examples/upload`;
const Q = 'How much diesel did Plant A use in FY2025-26?';
const ANSWER = 'Plant A used 41,500 litres of diesel.';
const NOTE = 'energy-note.md';
/** One CSV line; every cell quoted (answers contain commas). */
const line = (...cells: string[]) => cells.map((c) => `"${c}"`).join(',');
const CSV = [
  'question,answer,source_file,page,quote,origin,split',
  line(Q, ANSWER, NOTE, '', NOTE_QUOTE, 'uploaded', ''),
  line(Q, ANSWER, NOTE, '', NOTE_QUOTE, 'uploaded', ''),
  line('What did Plant A use?', 'It used 45,000 litres.', NOTE, '', NOTE_QUOTE),
  line(
    'What is the carbon budget?',
    '9,100 tCO2e.',
    'finance-memo.md',
    '',
    FINANCE_TEXT,
  ),
  line('What is the budget?', 'It is 9,100 tCO2e.', NOTE, '', ''),
].join('\n');

const send = (token: string, name: string, text: string) =>
  request(app).post(url).set(as(token)).attach('file', Buffer.from(text), name);

describe('upload Q&A pairs', () => {
  it('analyst -> 403; another org -> 404; wrong type -> 415', async () => {
    const a = await send(ORG01_ANALYST, 'p.csv', CSV);
    const o = await send(ORG02_ADMIN, 'p.csv', CSV);
    const t = await send(ORG01_ADMIN, 'p.txt', CSV);
    expect([a.status, o.status, t.status]).toEqual([403, 404, 415]);
  });

  it('good pair saved like a generated one; the rest say why', async () => {
    const r = await send(ORG01_ADMIN, 'pairs.csv', CSV);
    expect(r.status).toBe(200);
    expect(r.body).toEqual({
      added: 1,
      rejected: [
        { row: 2, reason: 'duplicate' },
        { row: 3, reason: 'number not in the passage' },
        // finance text is never trained into a model anyone can query
        {
          row: 4,
          reason: 'source_file is not a trainable file of this version',
        },
        { row: 5, reason: 'missing quote' },
      ],
    });
    const [ex] = await db()
      .select()
      .from(trainingExample)
      .where(eq(trainingExample.datasetVersionId, V));
    expect(ex).toMatchObject({
      question: Q,
      origin: 'uploaded',
      kind: 'qa',
      status: 'kept',
    });
    expect(ex!.sourceNo).toBeGreaterThan(0);
    expect(ex!.target).toContain(NOTE_QUOTE);
    expect(JSON.stringify(ex!.prompt)).toContain(Q);
    const [v] = await db()
      .select({ n: datasetVersion.exampleCount })
      .from(datasetVersion)
      .where(eq(datasetVersion.id, V));
    expect(v!.n).toBe(1);
  });
});
