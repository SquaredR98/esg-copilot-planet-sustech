/**
 * What: one source card, as the chat page shows it.
 * Called by: answer-question.ts.
 * Calls: nothing. toFound: one found passage for the saved trace.
 *
 * Example (real, 23 Dec 2026):
 *   toSource(1, <hit org01-energy-note.md p.1>, 'Total electricity consumed
 *     across both plants was 12,480 MWh in FY2025-26', true)
 *   -> { id: 1, file: 'org01-energy-note.md', fileSha256: 'c2edbcd45169',
 *        page: 1, sheet: null, rows: null, quote: 'Total electricity …',
 *        openUrl: '/api/files/f_908e9356ce0d/view?page=1', checked: true }
 *   A spreadsheet passage links ?sheet=Energy&row=4 instead of ?page=.
 */
import type { FoundPassage, Source } from '@esg/shared';
import type { Hit } from '@esg/shared/db';

export function toSource(
  n: number,
  h: Hit,
  quote: string,
  checked: boolean,
): Source {
  const at =
    h.passage.pageStart != null
      ? `?page=${h.passage.pageStart}`
      : `?sheet=${h.passage.sheet}&row=${h.passage.rows}`;
  return {
    id: n,
    file: h.file.fileName,
    fileSha256: h.file.sha256.slice(0, 12), // shown so a reader can verify
    page: h.passage.pageStart,
    sheet: h.passage.sheet,
    rows: h.passage.rows,
    quote,
    openUrl: `/api/files/${h.file.id}/view${at}`,
    checked,
  };
}

/** Where a found passage is, and its search score (for the trace). */
export const toFound = (h: Hit): FoundPassage => ({
  file: h.file.fileName,
  page: h.passage.pageStart,
  sheet: h.passage.sheet,
  rows: h.passage.rows,
  score: Number(h.score.toFixed(4)),
});
