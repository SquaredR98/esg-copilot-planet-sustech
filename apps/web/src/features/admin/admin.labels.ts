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
import type { ActivityEntry, AnswerTrace } from './admin.types';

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

type Place = { page: number | null; sheet: string | null; rows: string | null };

/** 'p. 3' for documents, 'Monthly_Data row 2' for spreadsheets. */
export const placeOf = (p: Place) =>
  p.page != null ? `p. ${p.page}` : `${p.sheet ?? ''} row ${p.rows ?? '?'}`;

/**
 * The checks this answer went through, in words, from its saved trace.
 * Example (real, 'How long are evidence files kept?'): ['Searched: 6
 *   passages, best score 0.708', 'Every sentence is backed by a found
 *   passage', '1 of 1 quotes found word for word in the file']
 */
export function checksOf(t: AnswerTrace): string[] {
  const out: string[] = [];
  const found = t.found ?? [];
  const best = Math.max(...found.map((f) => f.score));
  if (found.length)
    out.push(`Searched: ${found.length} passages, best score ${best}`);
  else out.push('No search: answered or stopped before search');
  for (const h of t.helperCalls) out.push(`Calculated by code: ${h.name}`);
  const removed = t.removedStatements ?? [];
  if (removed.length)
    out.push(`${removed.length} sentence(s) removed: no source backs them`);
  else if (found.length && t.sources.length)
    out.push('Every sentence is backed by a found passage');
  const ok = t.sources.filter((s) => s.checked).length;
  if (t.sources.length)
    out.push(
      `${ok} of ${t.sources.length} quotes found word for word in the file`,
    );
  return out;
}
