/**
 * What: Excel (.xlsx) or CSV -> one unit per row, written as
 *   "column: value; column: value" so the header travels with each value.
 * Called by: parse-file.ts.
 *
 * The header is the first row (of the first 5) with 2+ filled cells; rows
 * above it (a title or a "FICTIONAL COMPANY" banner) are skipped.
 * Examples (real, Facility_Data_FY2025-26.xlsx):
 *   Monthly_Data, header row 1, row 2 -> { sheet: 'Monthly_Data', row: 2,
 *     text: 'facility_code: FAC-PUNE; month: 2025-04; electricity_kwh:
 *     621960; diesel_litres: 5660; …' }
 *   Facilities, banner row 1, header row 2, row 3 -> 'facility_code:
 *     FAC-PUNE; name: Pune Plant; city: Pune; …; floor_area_m2: 18500; …'
 *   Read_Me has no such row: each line is kept as plain text, e.g.
 *     row 4 -> 'Use emission_factors.csv for calculations; …'
 * Row numbers match what Excel shows. pageCount = number of sheets.
 * Formula cells give their computed value, never the formula.
 */
import ExcelJS from 'exceljs';
import type { ParseResult, Unit } from './types.js';

const HEADER_SEARCH_ROWS = 5;
type Row = { n: number; cells: string[] }; // cells[0] = column A

export async function parseTable(
  filePath: string,
  ext: string,
): Promise<ParseResult> {
  const wb = new ExcelJS.Workbook();
  if (ext === '.csv') await wb.csv.readFile(filePath);
  else await wb.xlsx.readFile(filePath);
  const res: ParseResult = { units: [], pageCount: 0, warnings: [] };
  wb.eachSheet((ws) => {
    res.pageCount++;
    const rows: Row[] = [];
    ws.eachRow((row, n) => {
      const cells = (row.values as unknown[]).slice(1).map(cellText);
      rows.push({ n, cells });
    });
    res.units.push(...sheetUnits(ws.name, rows));
  });
  return res;
}

function sheetUnits(sheet: string, rows: Row[]): Unit[] {
  const filled = (r: Row) => r.cells.filter((c) => c !== '').length;
  const header = rows.slice(0, HEADER_SEARCH_ROWS).find((r) => filled(r) >= 2);
  if (!header) {
    return rows
      .filter((r) => filled(r) > 0)
      .map((r) => ({
        text: r.cells.filter(Boolean).join(' '),
        sheet,
        row: r.n,
      }));
  }
  return rows
    .filter((r) => r.n > header.n)
    .map((r) => ({ text: rowText(header.cells, r.cells), sheet, row: r.n }))
    .filter((u) => u.text !== '');
}

/** ['month','kwh'] + ['2025-04', '621960'] -> 'month: 2025-04; kwh: 621960' */
const rowText = (header: string[], cells: string[]) =>
  cells
    .map((v, i) => [header[i], v] as const)
    .filter(([, v]) => v !== '')
    .map(([h, v]) => `${h || 'col'}: ${v}`)
    .join('; ');

/** A cell as text: formula -> its result, rich text -> plain, date -> ISO. */
function cellText(v: unknown): string {
  if (v == null) return '';
  if (typeof v === 'object' && 'result' in v)
    return String((v as { result: unknown }).result ?? '');
  if (typeof v === 'object' && 'richText' in v)
    return (v as { richText: { text: string }[] }).richText
      .map((r) => r.text)
      .join('');
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).trim();
}
