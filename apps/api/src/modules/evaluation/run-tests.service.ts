/**
 * What: runs the whole test set on one model and saves the result.
 *   Every question goes through answerQuestion, the SAME steps chat uses
 *   (search with the user's access, model, sentence + number checks), as
 *   the demo user the question names; only HTTP and saving the chat are
 *   skipped. One run at a time (they share one GPU with chat).
 * Called by: evaluation.controller.ts (Run tests button), test-worker.ts
 *   (new drafts), scripts/run-tests.ts (command line).
 * Calls: test-set.ts, score-answer.ts, summarise.ts, the chat module.
 *
 * Example: runTests('org01-esg-v3') -> test_run row { modelVersionId:
 *   'org01-esg-v3', testSetVersion: '3f9c…', scores: { overall: …, … },
 *   exampleAnswers: [one per question] }; the model's scores are updated,
 *   and the quality gate compares them when it is published.
 */
import type { ChatAnswer } from '@esg/shared';
import { HttpError } from '../../common/http-error.js';
import type { Principal } from '../../common/principal.js';
import { answerQuestion } from '../chat/index.js';
import * as repo from './evaluation.repository.js';
import { scoreAnswer } from './score-answer.js';
import { summarise, type Marked } from './summarise.js';
import { loadTestSet, TEST_USERS, type TestQuestion } from './test-set.js';

let running: string | null = null;
/** A question that threw (e.g. Ollama down) is wrong, never "not found". */
const FAILED = {
  statusOk: false,
  included: false,
  leaked: false,
  supported: false,
  correct: false,
};
export const runningModel = () => running;

export async function runTests(modelId: string) {
  if (running) throw new HttpError(409, `tests are running for ${running}`);
  const model = await repo.findModel(modelId);
  if (!model) throw new HttpError(404, 'not found');
  running = modelId;
  try {
    const { questions, version } = loadTestSet();
    const users = await testPrincipals();
    const modelName = model.addonUri ? model.id : model.baseModel;
    const rows: (Marked & { a: ChatAnswer; customerId: string })[] = [];
    for (const q of questions) {
      const user = users[q.user];
      const a = await ask(q, user, modelName, model.id);
      const failed = a.requestId.endsWith('_error');
      const mark = failed ? FAILED : scoreAnswer(q, a);
      rows.push({ q, a, mark, customerId: user.customerId });
    }
    return await repo.saveRun({
      modelVersionId: model.id,
      testSetVersion: version,
      scores: summarise(rows),
      exampleAnswers: rows.map(({ q, a, mark, customerId }) => ({
        id: q.id,
        customerId, // the API shows a customer only its own answers
        type: q.type,
        question: q.question,
        status: a.status,
        answer: a.answer.slice(0, 500),
        files: a.sources.map((s) => s.file),
        ...mark,
      })),
    });
  } finally {
    running = null;
  }
}

async function ask(
  q: TestQuestion,
  principal: Principal,
  modelName: string,
  modelVersion: string,
): Promise<ChatAnswer> {
  try {
    return await answerQuestion({
      principal,
      question: q.question,
      history: q.history,
      modelName,
      modelVersion,
      requestId: `test_${q.id}`,
    });
  } catch (e) {
    return {
      answer: `error: ${(e as Error).message}`,
      status: 'not_found',
      modelVersion,
      sources: [],
      helperCalls: [],
      requestId: `test_${q.id}_error`,
    };
  }
}

/** The three demo users as signed-in principals. */
async function testPrincipals() {
  const rows = await repo.findUsers(Object.values(TEST_USERS));
  const byEmail = new Map(rows.map((u) => [u.email, u]));
  const out = {} as Record<keyof typeof TEST_USERS, Principal>;
  for (const [key, email] of Object.entries(TEST_USERS)) {
    const u = byEmail.get(email);
    if (!u) throw new HttpError(500, `test user ${email} is missing`);
    out[key as keyof typeof TEST_USERS] = {
      userId: u.id,
      customerId: u.customerId,
      role: u.role,
      accessGroups: u.accessGroups,
    };
  }
  return out;
}
