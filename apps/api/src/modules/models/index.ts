/**
 * Models module: the model registry: list versions, publish / roll back.
 * Other code uses ONLY these exports.
 *
 * Where to look:
 *   models.routes.ts       the URLs and the middleware on each
 *   models.controller.ts   HTTP in/out
 *   models.service.ts      list (own + shared base model)
 *   publish.service.ts     publish = retire current + publish new, gated
 *   quality-gate.ts        isWorse: the rule, with examples
 *   models.repository.ts   SQL for model_version
 *
 * Where models come from: training/trainer.py inserts a DRAFT
 * model_version after a successful run (see the training module).
 */
export { modelsRouter } from './models.routes.js';
