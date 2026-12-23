/**
 * What: the test worker. Every 30 s it looks for models (draft or
 *   published) that have no run on the current test set, and tests the
 *   oldest one. So a model the trainer just registered is tested on its
 *   own, and so is the base model after the test set changes. It waits
 *   while a training job is queued or running (they share the GPU).
 * Called by: server.ts (not in automated tests; off with TEST_WORKER=off).
 * Calls: evaluation.repository.ts, run-tests.service.ts.
 *
 * Example (23 Dec): first tick -> tests 'base', next ticks ->
 *   'org01-esg-v1', 'org01-esg-v2', 'org01-esg-v3', then nothing to do.
 */
import { isTraining, modelsWithoutRun } from './evaluation.repository.js';
import { runningModel, runTests } from './run-tests.service.js';
import { loadTestSet } from './test-set.js';

export function startTestWorker(everyMs = 30_000) {
  const tick = async () => {
    // One GPU: wait while a model is being tested or trained.
    if (runningModel() || (await isTraining())) return;
    const [next] = await modelsWithoutRun(loadTestSet().version);
    if (!next) return;
    console.log(`test worker: testing ${next}`);
    const run = await runTests(next);
    console.log(`test worker: ${next} overall ${run.scores.overall}`);
  };
  setInterval(() => {
    tick().catch((e) => console.error('test worker', e));
  }, everyMs).unref();
}
