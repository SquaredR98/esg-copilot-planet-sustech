/**
 * Turn an uploaded file into located text units: page (PDF/DOCX) or sheet + row
 * (Excel/CSV). The location travels with every unit so every answer can cite
 * file + page/row (Rule 1). File content is only ever READ as data — never
 * executed or evaluated.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

export interface Unit {
  text: string;
  page?: number;
  sheet?: string;
  row?: number;
  section?: string;
}

export interface ParseResult {
  units: Unit[];
  pageCount: number;
  warnings: string[];
}

export async function parseFile(filePath: string): Promise<ParseResult> {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.pdf':
      return parsePdf(filePath);
    case '.docx':
      return parseDocx(filePath);
    case '.xlsx':
    case '.csv':
      return parseTable(filePath, ext);
    case '.md':
    case '.txt':
      return {
        units: [{ text: await readFile(filePath, 'utf8'), page: 1 }],
        pageCount: 1,
        warnings: [],
      };
    default:
      throw new Error(`Unsupported file type: ${ext}`);
  }
}

async function parsePdf(filePath: string): Promise<ParseResult> {
  const data = new Uint8Array(await readFile(filePath));
  // pdf.js only extracts text here; PDF scripts are never run
  const task = getDocument({ data });
  const doc = await task.promise;
  const res: ParseResult = { units: [], pageCount: doc.numPages, warnings: [] };
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const text = content.items
      .map((it) => ('str' in it ? it.str + (it.hasEOL ? '\n' : ' ') : ''))
      .join('');
    if (!text.trim()) {
      // No text layer -> probably a scanned page. OCR is out of scope: warn and
      // skip.
      res.warnings.push(`page ${i}: no text layer (scanned?), skipped`);
      continue;
    }
    res.units.push({ text, page: i });
  }
  await task.destroy();
  return res;
}

/**
 * DOCX has no fixed pages. Word saves <w:lastRenderedPageBreak/> markers where
 * pages broke the last time it rendered the file, plus explicit page breaks; we
 * count both. Headings become `section`.
 */
async function parseDocx(filePath: string): Promise<ParseResult> {
  const zip = await JSZip.loadAsync(await readFile(filePath));
  const xml = (await zip.file('word/document.xml')?.async('string')) ?? '';
  const res: ParseResult = { units: [], pageCount: 1, warnings: [] };
  let page = 1;
  let section: string | undefined;
  let buf: string[] = [];
  const flush = () => {
    if (buf.length) res.units.push({ text: buf.join('\n'), page, section });
    buf = [];
  };

  for (const para of xml.match(/<w:p[ >][\s\S]*?<\/w:p>/g) ?? []) {
    const breaks = (
      para.match(/<w:lastRenderedPageBreak\/>|<w:br w:type="page"\/>/g) ?? []
    ).length;
    if (breaks) {
      flush();
      page += breaks;
    }
    const text = [...para.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)]
      .map((m) => decodeXml(m[1]!))
      .join('');
    if (!text.trim()) continue;
    if (/<w:pStyle w:val="Heading\d?"/i.test(para)) {
      flush();
      section = text.trim();
    }
    buf.push(text);
  }
  flush();
  res.pageCount = page;
  if (!/lastRenderedPageBreak/.test(xml))
    res.warnings.push(
      'docx has no saved page markers; page numbers approximate',
    );
  return res;
}

/**
 * One unit per row as "column: value; ..." so the header travels with each
 * value. Row numbers match Excel.
 */
async function parseTable(filePath: string, ext: string): Promise<ParseResult> {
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

function cellText(v: unknown): string {
  if (v == null) return '';
  if (typeof v === 'object' && 'result' in v)
    return String((v as { result: unknown }).result ?? ''); // formula cell
  if (typeof v === 'object' && 'richText' in v)
    return (v as { richText: { text: string }[] }).richText
      .map((r) => r.text)
      .join('');
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).trim();
}

function decodeXml(s: string) {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}
