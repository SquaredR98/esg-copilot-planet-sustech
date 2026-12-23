/**
 * What: one row of GET /api/models (only the fields the page uses).
 *
 * Example (org01, real 23 Dec):
 *   { id: 'base', baseModel: 'qwen2.5:1.5b-instruct', status: 'published',
 *     scores: {}, shared: true }
 * A trained version looks like id 'org01-esg-v1', shared false,
 * scores { overall: 0.82, … } once its test run has finished.
 */
export interface ModelRow {
  id: string;
  baseModel: string;
  status: string;
  scores: Record<string, number>;
  shared: boolean;
}
