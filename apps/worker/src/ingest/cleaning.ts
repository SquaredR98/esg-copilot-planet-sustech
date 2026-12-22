/**
 * Cleaning + chunking. Strips repeated headers/footers and splits text into
 * passages that never cross a page/row boundary, so the citation location stays
 * exact.
 */
import type { Unit } from './parsers.js';

const TARGET_CHARS = 1200;
const OVERLAP_CHARS = 150;

/**
 * Key used to spot repeated lines. Lines must repeat exactly — except
 * page-number lines ("Page 3 of 40", "3 / 40", "- 3 -"), whose digits are
 * normalised so they match each other. (Normalising digits everywhere would
 * wrongly delete body lines like "Scope 1 ..." / "Scope 2 ...".)
 */
const PAGE_NUMBER = /^[-–\s]*(page\s*)?\d+(\s*(of|\/)\s*\d+)?[-–\s]*$/i;
const shape = (line: string) => {
  const l = line.toLowerCase().trim();
  return PAGE_NUMBER.test(l) ? '<page-number>' : l;
};

/**
 * A line among the first/last 2 lines of >= half the pages is a header/footer.
 */
export function stripHeadersFooters(units: Unit[], minShare = 0.5): Unit[] {
  const pages = units.filter((u) => u.page != null && u.sheet == null);
  if (pages.length < 4) return units;
  const counts = new Map<string, number>();
  for (const u of pages) {
    const lines = u.text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    for (const l of new Set(
      [...lines.slice(0, 2), ...lines.slice(-2)].map(shape),
    ))
      counts.set(l, (counts.get(l) ?? 0) + 1);
  }
  const boiler = new Set(
    [...counts].filter(([, n]) => n / pages.length >= minShare).map(([l]) => l),
  );
  for (const u of pages)
    u.text = u.text
      .split('\n')
      .filter((l) => !boiler.has(shape(l)))
      .join('\n');
  return units;
}

export function chunkUnit(u: Unit): string[] {
  const text = u.text.replace(/[ \t]+/g, ' ').trim();
  if (!text) return [];
  if (text.length <= TARGET_CHARS) return [text];
  const chunks: string[] = [];
  let cur = '';
  for (const para of text.split(/\n\s*\n/)) {
    if (cur && cur.length + para.length > TARGET_CHARS) {
      chunks.push(cur.trim());
      // overlap so a sentence split across chunks is still findable
      cur = cur.slice(-OVERLAP_CHARS);
    }
    cur += '\n\n' + para;
  }
  if (cur.trim()) chunks.push(cur.trim());
  // Hard-split anything still far too long (e.g. one giant paragraph)
  return chunks.flatMap((c) => {
    const out: string[] = [];
    while (c.length > TARGET_CHARS * 1.5) {
      out.push(c.slice(0, TARGET_CHARS));
      c = c.slice(TARGET_CHARS - OVERLAP_CHARS);
    }
    out.push(c);
    return out;
  });
}
