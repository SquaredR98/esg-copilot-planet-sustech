/**
 * What: splits a Markdown / text file into one unit per "## " section,
 *   so each passage is about ONE thing (search finds "Water" on its own
 *   instead of a whole-file passage where it is a small part). Each
 *   section starts with the file's "# " title, so the company name stays
 *   with the fact. No headings -> the whole file is one unit.
 * Called by: parse-file.ts. Tested in ../ingest.test.ts.
 *
 * Example (real, Kestrel_Energy_Summary_FY2025-26.md):
 *   '# Kestrel Textiles – Energy and Fuel Summary FY2025-26\n…\n## Water\n
 *    The Tiruppur Dyeing Unit withdrew 38,600 kilolitres …'
 *   -> [ …, { section: 'Water', page: 1, text: 'Kestrel Textiles – Energy
 *        and Fuel Summary FY2025-26 – Water\nThe Tiruppur Dyeing Unit
 *        withdrew 38,600 kilolitres …' }, … ]
 */
import type { Unit } from './types.js';

export function splitMarkdown(text: string): Unit[] {
  const title = /^#\s+(.+)$/m.exec(text)?.[1]?.trim();
  const parts = text.split(/^##\s+/m);
  if (parts.length === 1) return [{ text, page: 1 }];
  const [intro, ...sections] = parts;
  const units: Unit[] = [{ text: intro!, page: 1 }];
  for (const s of sections) {
    const nl = s.indexOf('\n');
    const heading = (nl < 0 ? s : s.slice(0, nl)).trim();
    const body = nl < 0 ? '' : s.slice(nl + 1).trim();
    const label = title ? `${title} – ${heading}` : heading;
    units.push({ text: `${label}\n${body}`, page: 1, section: heading });
  }
  return units;
}
