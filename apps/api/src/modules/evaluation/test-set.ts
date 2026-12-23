/**
 * What: the test set: data/test_questions.jsonl, one question per line,
 *   checked with zod. Its version is the first 12 hex characters of the
 *   file's sha256, so a test run always says which questions it used.
 * Called by: run-tests.service.ts, test-worker.ts.
 *
 * Example line (real):
 *   { "id": "Q08", "type": "access_control", "user": "analyst",
 *     "question": "What is the carbon budget for FY2026-27?",
 *     "expect": { "status": "not_found" }, "forbid": ["9100", …] }
 *   user: analyst = analyst@org01.test (all_staff), admin =
 *   admin@org01.test (all_staff + finance), org02 = admin@org02.test.
 *   status 'a|b' = either is right; include items 'a|b' = either word.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

export const TEST_SET_FILE = path.resolve(
  import.meta.dirname,
  '../../../../../data/test_questions.jsonl',
);

const Question = z.object({
  id: z.string(),
  type: z.string(),
  user: z.enum(['analyst', 'admin', 'org02']),
  question: z.string(),
  history: z
    .array(
      z.object({ role: z.enum(['user', 'assistant']), content: z.string() }),
    )
    .default([]),
  expect: z.object({
    status: z.string(),
    include: z.array(z.string()).default([]),
    file: z.string().optional(),
  }),
  forbid: z.array(z.string()).default([]),
  note: z.string().optional(),
});
export type TestQuestion = z.infer<typeof Question>;

export function loadTestSet(file = TEST_SET_FILE) {
  const text = readFileSync(file, 'utf8');
  const questions = text
    .split('\n')
    .filter((l) => l.trim())
    .map((l) => Question.parse(JSON.parse(l)));
  const version = createHash('sha256').update(text).digest('hex').slice(0, 12);
  return { questions, version };
}

/** The demo users each test question is asked as. */
export const TEST_USERS = {
  analyst: 'analyst@org01.test',
  admin: 'admin@org01.test',
  org02: 'admin@org02.test',
} as const;
