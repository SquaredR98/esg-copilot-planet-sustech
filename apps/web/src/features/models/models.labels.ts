/**
 * What: how model values are shown on screen.
 *
 * Examples:
 *   formatOverall({ overall: 0.823 }) -> '82%'
 *   formatOverall({})                 -> '—'   (not tested yet, e.g. 'base')
 *   describePublishError(409 ApiError) -> 'Blocked by the quality gate: …'
 */
import { ApiError } from '@/lib/api';

export const formatOverall = (scores: Record<string, number>) =>
  scores.overall != null ? `${Math.round(scores.overall * 100)}%` : '—';

// 409 = the API's quality gate: the new version scores worse than the live
// one. TODO: an override-with-reason dialog (the API accepts overrideReason).
export const describePublishError = (e: Error) =>
  e instanceof ApiError && e.status === 409
    ? 'Blocked by the quality gate: this version scores worse ' +
      'than the current one.'
    : e.message;
