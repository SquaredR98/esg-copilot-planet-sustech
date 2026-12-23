/**
 * What: Excel (.xlsx) or CSV -> one unit per row, written as
 *   "column: value; column: value" so the header travels with each value.
 * Called by: parse-file.ts.
 *
 * Example: sheet 'Energy', header row 'Plant | Diesel (L)', row 4
 *   'A | 41500' -> { sheet: 'Energy', row: 4,
 *   text: 'Plant: A; Diesel (L): 41500' }
 * Row numbers match what Excel shows. pageCount = number of sheets.
 * Formula cells give their computed value, never the formula.
 */
import ExcelJS from 'exceljs';
import type { ParseResult } from './types.js';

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
    const header = (ws.getRow(1).values as unknown[]).map((v) =>
      String(v ?? '').trim(),
    );
    ws.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const cells = (row.values as unknown[])
        .map((v, col) => [header[col], cellText(v)] as const)
        .filter(([h, v]) => h !== undefined && v !== '')
        .map(([h, v]) => `${h || 'col'}: ${v}`);
      if (cells.length)
        res.units.push({
          text: cells.join('; '),
          sheet: ws.name,
          row: rowNumber,
        });
    });
  });
  return res;
}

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
