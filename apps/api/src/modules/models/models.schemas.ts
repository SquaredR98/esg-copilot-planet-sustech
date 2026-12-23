/**
 * What: shapes of the models module's requests.
 * Called by: models.routes.ts.
 *
 * Example:
 *   POST /api/models/mv_…/publish  {}                  normal publish
 *   POST /api/models/mv_…/publish  { "overrideReason": "scores are within
 *        noise; client asked" }   publish although the gate failed
 */
export { PublishRequest } from '@esg/shared';
