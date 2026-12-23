/**
 * What: what every parser returns: the file's text in located units.
 *   A unit never spans two pages (PDF / Word) or two rows (Excel / CSV), so
 *   every passage cut from it can be cited by file + page or sheet + row.
 *
 * Examples (real):
 *   org01-energy-note.md      -> 1 unit { page: 1, text: '# Org One energy
 *                                note FY2025-26 …' }, pageCount 1
 *   BRSR_Core_Format_2023.pdf -> 8 units (page 1 … 8), pageCount 8
 *   a spreadsheet row         -> { sheet: 'Energy', row: 4,
 *                                text: 'Plant: A; Diesel (L): 41500' }
 */
export interface Unit {
  text: string;
  page?: number;
  sheet?: string;
  row?: number;
  section?: string; // Word heading the text sits under
}

export interface ParseResult {
  units: Unit[];
  pageCount: number; // sheets for Excel / CSV
  warnings: string[]; // shown to the admin on the Data page
}
