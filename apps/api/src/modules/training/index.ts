/**
 * Training module: estimate, start, watch and cancel LoRA training jobs.
 * Other code uses ONLY these exports.
 *
 * Where to look:
 *   training.routes.ts          the URLs and the middleware on each
 *   training.controller.ts      HTTP in/out
 *   estimate.service.ts         examples / hours / cost before starting
 *   start-training.service.ts   the 5 checks, then a queued job row
 *   jobs.service.ts             list, one job (log tail), cancel
 *   jobs.repository.ts          SQL for training_job
 *   readiness.repository.ts     SQL: usable examples, GPU quota
 *   training.schemas.ts         request shapes
 *
 * Who trains: training/trainer.py on the GPU PC polls training_job for
 * 'queued' rows, exports the train-split examples (prompt + target) to
 * JSONL, runs training/train_lora.py (Qwen2.5-1.5B + LoRA, 4-bit), copies
 * progress/loss back into the row every 2 s, then registers the adapter in
 * Ollama and inserts a DRAFT model_version (publish it: models module).
 * Test-split examples never leave the database (they are for evaluation).
 */
export { trainingRouter } from './training.routes.js';
