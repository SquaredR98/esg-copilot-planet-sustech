/**
 * What: removes running headers and footers (company name, "Page 3 of 40")
 *   that repeat on most pages, so they don't pollute every passage.
 * Called by: ingest-file.ts, before cutting passages.
 *
 * Rule: a line that is among the first 2 or last 2 lines of at least half
 *   the pages is a header / footer, and is removed from every page.
 *   Only for documents with 3+ pages, and never for spreadsheet rows.
 * Example: 'Acme Ltd – Sustainability Report 2025' on top of 30 of 40 pages
 *   -> removed everywhere; 'Scope 1 emissions' on 2 pages -> kept.
 * Lines must repeat exactly, except page numbers: a page-number line
 *   ('Page 3 of 40', '3 / 40', '- 3 -') or a line ENDING in one (real:
 *   'Northwind Components Pvt. Ltd. | Vendor ESG Guidelines   Page 2')
 *   has the number normalised, so the copies on each page match.
 *   Normalising digits everywhere would wrongly match body lines like
 *   'Scope 1 …' / 'Scope 2 …'.
 */
import type { Unit } from '../parse/types.js';

const PAGE_NUMBER = /^[-–\s]*(page\s*)?\d+(\s*(of|\/)\s*\d+)?[-–\s]*$/i;
const ENDS_WITH_PAGE = /\bpage\s*\d+(\s*(of|\/)\s*\d+)?\s*$/i;
const MIN_PAGES = 3;

/** 'Page 3 of 40' -> '<page-number>'; '… SOP Page 2' -> '… sop <page>' */
const shape = (line: string) => {
  const l = line.toLowerCase().replace(/\s+/g, ' ').trim();
  if (PAGE_NUMBER.test(l)) return '<page-number>';
  return l.replace(ENDS_WITH_PAGE, '<page>');
};

export function stripHeadersFooters(units: Unit[], minShare = 0.5): Unit[] {
  const pages = units.filter((u) => u.page != null && u.sheet == null);
  if (pages.length < MIN_PAGES) return units;
  const boiler = repeatedEdgeLines(pages, minShare);
  for (const u of pages)
    u.text = u.text
      .split('\n')
      .filter((l) => !boiler.has(shape(l)))
      .join('\n');
  return units;
}

/** Shapes of the edge lines found on >= minShare of the pages. */
function repeatedEdgeLines(pages: Unit[], minShare: number) {
  const counts = new Map<string, number>();
  for (const u of pages) {
    const lines = u.text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const edges = [...lines.slice(0, 2), ...lines.slice(-2)].map(shape);
    for (const l of new Set(edges)) counts.set(l, (counts.get(l) ?? 0) + 1);
  }
  return new Set(
    [...counts].filter(([, n]) => n / pages.length >= minShare).map(([l]) => l),
  );
}
