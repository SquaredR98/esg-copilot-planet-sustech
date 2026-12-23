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

  it('xlsx: skips a banner row above the header (starter)', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'esg-'));
    const file = path.join(dir, 'facility.xlsx');
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Facilities');
    ws.addRow(['FICTIONAL COMPANY. SAMPLE DOCUMENT.']);
    ws.addRow(['facility_code', 'name', 'floor_area_m2']);
    ws.addRow(['FAC-PUNE', 'Pune Plant', 18500]);
    const notes = wb.addWorksheet('Read_Me');
    notes.addRow(['FICTIONAL COMPANY. SAMPLE DOCUMENT.']);
    notes.addRow(['Values are fictional.']);
    await wb.xlsx.writeFile(file);

    const r = await parseFile(file);
    expect(r.units).toEqual([
      {
        text: 'facility_code: FAC-PUNE; name: Pune Plant; floor_area_m2: 18500',
        sheet: 'Facilities',
        row: 3,
      },
      { text: 'FICTIONAL COMPANY. SAMPLE DOCUMENT.', sheet: 'Read_Me', row: 1 },
      { text: 'Values are fictional.', sheet: 'Read_Me', row: 2 },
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

  it('md: one unit per ## section, each led by the # title', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'esg-'));
    const file = path.join(dir, 'f.md');
    await writeFile(
      file,
      '# Kestrel Summary\nIntro.\n\n## Water\nRecycled 71 percent.\n',
    );
    const r = await parseFile(file);
    expect(r.units).toHaveLength(2);
    expect(r.units[1]).toEqual({
      text: 'Kestrel Summary – Water\nRecycled 71 percent.',
      page: 1,
      section: 'Water',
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

  it('strips a header line that ends with its page number (3 pages)', () => {
    const units = [1, 2, 3].map((p) => ({
      text: `Northwind | Vendor ESG Guidelines   Page ${p}\nRule ${p}.`,
      page: p,
    }));
    const out = stripHeadersFooters(units);
    expect(out.map((u) => u.text)).toEqual(['Rule 1.', 'Rule 2.', 'Rule 3.']);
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
