/**
 * Evaluation module: run the test set on a model, score it, keep results.
 * Other code uses ONLY these exports.
 *
 * Where to look:
 *   test-set.ts               data/test_questions.jsonl + its version
 *   run-tests.service.ts      ask every question through the chat steps
 *   score-answer.ts           mark one reply (correct, supported, leaked)
 *   summarise.ts              marks -> scores (overall, leakage_failures…)
 *   test-worker.ts            tests new models by itself every 30 s
 *   evaluation.routes.ts      POST / GET /api/models/:id/test-runs
 *   evaluation.repository.ts  SQL for test_run
 *
 * The scores land on model_version.scores, which the models module's
 * quality gate compares before publishing.
 */
export { evaluationRouter } from './evaluation.routes.js';
export { runTests } from './run-tests.service.js';
export { startTestWorker } from './test-worker.js';
