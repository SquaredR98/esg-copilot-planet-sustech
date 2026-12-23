/**
 * What: units -> passage rows ready to save: cut, mask personal data,
 *   drop empty and repeated text.
 * Called by: ingest-file.ts.
 * Calls: clean/chunk-unit.ts, maskPii (packages/shared/src/pii.ts).
 *
 * Example (real, org01-energy-note.md): 1 unit -> 1 passage of 273
 *   characters; 'contact the sustainability lead at <an email> or
 *   <a phone number>' now reads '… at [EMAIL] or [PHONE].', so
 *   masked = { EMAIL: 1, PHONE: 1 }.
 * Real, Vendor_Guidelines.pdf: masked = { NAME: 2, PHONE: 2, EMAIL: 2 }.
 * Dropped: passages under 20 characters, and the same text seen twice in
 *   this file (case and spacing ignored).
 */
import { findNames, maskPii } from '@esg/shared';
import type { passage, sourceFile } from '@esg/shared/db';
import { chunkUnit } from './clean/chunk-unit.js';
import type { Unit } from './parse/types.js';

export type PassageRow = typeof passage.$inferInsert;
type File = typeof sourceFile.$inferSelect;

export function makePassages(file: File, units: Unit[]) {
  const masked: Record<string, number> = {};
  const seen = new Set<string>();
  const rows: PassageRow[] = [];
  // Names from the whole file, so page 1 is masked even when the email
  // that reveals the name is on page 3.
  const names = findNames(units.map((u) => u.text).join('\n'));
  for (const u of units) {
    for (const chunk of chunkUnit(u)) {
      const { text, counts } = maskPii(chunk, names);
      for (const [k, n] of Object.entries(counts))
        masked[k] = (masked[k] ?? 0) + n;
      const key = text.toLowerCase().replace(/\s+/g, ' ');
      if (key.length < 20 || seen.has(key)) continue;
      seen.add(key);
      rows.push(toRow(file, u, text));
    }
  }
  return { rows, masked };
}

/** The passage keeps the unit's location and the file's access group. */
const toRow = (file: File, u: Unit, text: string): PassageRow => ({
  fileId: file.id,
  customerId: file.customerId,
  accessGroup: file.accessGroup,
  pageStart: u.page ?? null,
  pageEnd: u.page ?? null,
  section: u.section ?? null,
  sheet: u.sheet ?? null,
  rows: u.row != null ? String(u.row) : null,
  text,
});
