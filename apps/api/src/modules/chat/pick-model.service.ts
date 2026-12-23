/**
 * What: which model answers? The one asked for, if it is published and
 *   yours or shared; else your organisation's newest published model; else
 *   the shared base model.
 * Called by: ask.service.ts.
 * Calls: chat.repository.ts.
 *
 * Example (org01, 23 Dec 2026, nothing trained yet):
 *   pickModel('org01') -> { id: 'base', baseModel: 'qwen2.5:1.5b-instruct',
 *     addonUri: null, … }   modelName: 'qwen2.5:1.5b-instruct'
 *   after org01 publishes org01-esg-v1: pickModel('org01') -> that one,
 *     modelName 'org01-esg-v1' (training/trainer.py registers each adapter
 *     in Ollama under the same name as its model_version id)
 *   pickModel('org01', 'org02-esg-v1') -> HttpError 404
 */
import { env } from '@esg/shared';
import { HttpError } from '../../common/http-error.js';
import { findPublishedModel } from './chat.repository.js';

export async function pickModel(customerId: string, versionId?: string) {
  const owners = [customerId, env().SHARED_CUSTOMER_ID];
  const model = await findPublishedModel(customerId, owners, versionId);
  if (!model) throw new HttpError(404, 'model version not available');
  // A fine-tuned version is an Ollama model named by its id.
  return { model, modelName: model.addonUri ? model.id : model.baseModel };
}
