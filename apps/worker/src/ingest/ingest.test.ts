import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { chunkUnit } from './clean/chunk-unit.js';
import { stripHeadersFooters } from './clean/strip-headers-footers.js';
import { parseFile } from './parse/parse-file.js';

describe('parseFile', () => {
  // one unit per row; the header travels with each value; Excel row numbers
  it('xlsx: one unit per row with header and row number', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'esg-'));
    const file = path.join(dir, 'facility.xlsx');
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('FY2025-26');
    ws.addRow(['facility', 'electricity_kwh']);
    ws.addRow(['Pune Plant', 120000]);
    ws.addRow(['Chennai Office', 8000]);
    await wb.xlsx.writeFile(file);

    const r = await parseFile(file);
    expect(r.units).toEqual([
      {
        text: 'facility: Pune Plant; electricity_kwh: 120000',
        sheet: 'FY2025-26',
        row: 2,
      },
      {
        text: 'facility: Chennai Office; electricity_kwh: 8000',
        sheet: 'FY2025-26',
        row: 3,
      },
    ]);
  });

  it('csv works the same way', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'esg-'));
    const file = path.join(dir, 'f.csv');
    await writeFile(file, 'factor_code,value\nDIESEL,2.68\n');
    const r = await parseFile(file);
    expect(r.units[0]).toMatchObject({
      text: 'factor_code: DIESEL; value: 2.68',
      row: 2,
    });
  });
});

describe('cleaning', () => {
  it('removes repeated headers/footers but keeps body text', () => {
    const units = [1, 2, 3, 4].map((p) => ({
      text: `ACME ESG Report\nBody text ${p}\nPage ${p} of 4`,
      page: p,
    }));
    const out = stripHeadersFooters(units);
    expect(out[0]!.text).toBe('Body text 1');
  });

  it('chunks long text without losing content', () => {
    const text = Array.from({ length: 30 }, (_, i) =>
      `Paragraph ${i} `.repeat(10),
    ).join('\n\n');
    const chunks = chunkUnit({ text, page: 1 });
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.length <= 1800)).toBe(true);
    expect(chunks.join(' ')).toContain('Paragraph 29');
  });
});
