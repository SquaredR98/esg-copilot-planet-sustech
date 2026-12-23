/**
 * What: words and number formats on the Admin pages.
 * Used by: OverviewStats, OutcomeBars, ActivityTable.
 *
 * Examples:
 *   formatPercent(9, 18)  -> '50%'      formatPercent(1, 0) -> '–'
 *   formatMs(312)         -> '312 ms'   formatMs(14711)     -> '14.7 s'
 *   isWarning({ action: 'file.delete' }) -> true (shown in red)
 *   isWarning({ action: 'model.publish', detail: { overrideReason:
 *     'within noise' } }) -> true (published past the quality gate)
 */
import type { ActivityEntry } from './admin.types';

export const OUTCOME_LABEL: Record<string, string> = {
  answered: 'Answered',
  partial: 'Partly answered',
  not_found: 'Not found',
  needs_clarification: 'Asked to clarify',
  refused: 'Off topic',
};

export const formatPercent = (n: number, of: number) =>
  of ? `${Math.round((n / of) * 100)}%` : '–';

export const formatMs = (ms: number) =>
  ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`;

/** Failed sign-ins, deletions and gate overrides stand out in red. */
export function isWarning(e: Pick<ActivityEntry, 'action' | 'detail'>) {
  if (e.action === 'login_failed' || e.action === 'file.delete') return true;
  return e.action === 'model.publish' && !!e.detail?.overrideReason;
}
