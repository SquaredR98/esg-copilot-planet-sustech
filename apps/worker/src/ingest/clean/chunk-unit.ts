/**
 * What: cuts one unit (a page or a row) into passages of about 1,200
 *   characters, the pieces search finds and chat shows as sources.
 * Called by: make-passages.ts.
 *
 * Rules:
 *   - never across units, so a passage always has ONE page / row to cite
 *   - cut between paragraphs; each new passage repeats the last 150
 *     characters of the previous one, so a sentence on the cut is still
 *     found whole in one of them
 *   - a single paragraph longer than 1,800 characters is cut hard
 * Examples (real): org01-energy-note.md, 273 characters -> 1 passage;
 *   BRSR_Core_Format_2023.pdf, 8 pages -> 9 passages.
 */
import type { Unit } from '../parse/types.js';

const TARGET_CHARS = 1200;
const OVERLAP_CHARS = 150;

export function chunkUnit(u: Unit): string[] {
  const text = u.text.replace(/[ \t]+/g, ' ').trim();
  if (!text) return [];
  if (text.length <= TARGET_CHARS) return [text];
  return byParagraph(text).flatMap(hardSplit);
}

function byParagraph(text: string): string[] {
  const chunks: string[] = [];
  let cur = '';
  for (const para of text.split(/\n\s*\n/)) {
    if (cur && cur.length + para.length > TARGET_CHARS) {
      chunks.push(cur.trim());
      cur = cur.slice(-OVERLAP_CHARS);
    }
    cur += '\n\n' + para;
  }
  if (cur.trim()) chunks.push(cur.trim());
  return chunks;
}

/** Anything still far too long (one giant paragraph) is cut by length. */
function hardSplit(c: string): string[] {
  const out: string[] = [];
  while (c.length > TARGET_CHARS * 1.5) {
    out.push(c.slice(0, TARGET_CHARS));
    c = c.slice(TARGET_CHARS - OVERLAP_CHARS);
  }
  out.push(c);
  return out;
}
