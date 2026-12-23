/**
 * What: "Upload Q&A pairs" on the Examples page. Each pair that passes the
 *   checks becomes a training example exactly like a generated one: the
 *   SAME search chat uses picks the sources (the cited passage is always
 *   among them), then the prompt and the JSON reply to learn are built.
 *   It waits for review ('kept'), with origin 'uploaded'.
 * Called by: examples.controller.ts (POST …/examples/upload).
 * Calls: read-pairs.ts, check-pair.ts, uploads.repository.ts, search,
 *   shared builders, audit.
 *
 * Example: uploadPairs(admin of org01, 'dsv_…', pairs.csv with 3 rows)
 *   -> { added: 2, rejected: [{ row: 3, reason: 'number not in the
 *        passage' }] }
 */
import {
  buildMessages,
  buildTarget,
  splitFor,
  TRAINABLE_GROUPS,
} from '@esg/shared';
import { search, toPromptPassage, withGold } from '@esg/shared/db';
import type { datasetVersion } from '@esg/shared/db';
import { HttpError } from '../../common/http-error.js';
import type { Principal } from '../../common/principal.js';
import { recordEvent } from '../audit/index.js';
import { requireVersion } from '../data/index.js';
import { type Candidate, checkPair, key } from './check-pair.js';
import type { UploadedPair } from './examples.schemas.js';
import { readPairs } from './read-pairs.js';
import * as uploads from './uploads.repository.js';

type Version = typeof datasetVersion.$inferSelect;
type File = { originalname: string; buffer: Buffer };

export async function uploadPairs(p: Principal, versionId: string, f: File) {
  const v = await requireVersion(versionId, p.customerId);
  if (v.status !== 'ready')
    throw new HttpError(409, 'wait until every file is read');
  const rows = readPairs(f.originalname, f.buffer.toString('utf8'));
  const candidates = await uploads.trainablePassages(v.fileIds, v.customerId);
  const seen = await uploads.questionsOf(v.id);
  const added: uploads.ExampleRow[] = [];
  const rejected: { row: number; reason: string }[] = [];
  for (const r of rows) {
    const checked = 'pair' in r ? checkPair(r.pair, candidates, seen) : r;
    if ('reason' in checked) rejected.push({ row: r.row, ...checked });
    else if ('pair' in r) {
      seen.add(key(r.pair));
      added.push(await toExample(v, r.pair, checked.passage));
    }
  }
  await uploads.insertExamples(v.id, added);
  await recordEvent({
    customerId: p.customerId,
    userId: p.userId,
    action: 'examples.upload',
    target: v.id,
    detail: { file: f.originalname, added: added.length, rejected },
  });
  return { added: added.length, rejected };
}

async function toExample(v: Version, pair: UploadedPair, gold: Candidate) {
  const scope = { customerId: v.customerId, accessGroups: TRAINABLE_GROUPS };
  const hits = await withGold(await search(scope, pair.question), gold.id);
  const sourceNo = hits.findIndex((h) => h.passage.id === gold.id) + 1;
  return {
    datasetVersionId: v.id,
    customerId: v.customerId,
    kind: 'qa' as const,
    origin: 'uploaded' as const,
    question: pair.question,
    answer: pair.answer,
    quote: pair.quote,
    passageId: gold.id,
    sourceFileId: gold.fileId,
    page: gold.pageStart,
    split: pair.split ?? splitFor(pair.question),
    sourceNo,
    contextIds: hits.map((h) => h.passage.id),
    prompt: buildMessages(pair.question, hits.map(toPromptPassage)),
    target: buildTarget({
      kind: 'qa',
      answer: pair.answer,
      sourceNo,
      quote: pair.quote,
    }),
  };
}
