/**
 * What: picks the parser for a file by its extension.
 * Called by: ingest-file.ts.
 * Calls: parse/pdf.ts, parse/docx.ts, parse/table.ts, parse/markdown.ts.
 *
 * Example: parseFile('/…/uploads/org01/c2ed….md')
 *   -> { units: [{ text: '# Northwind Components energy note …', page: 1 },
        { section: 'Electricity', text: '… – Electricity\n…', page: 1 }],
 *        pageCount: 1, warnings: [] }
 * File content is only ever READ as data, never executed or evaluated.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseDocx } from './docx.js';
import { splitMarkdown } from './markdown.js';
import { parsePdf } from './pdf.js';
import { parseTable } from './table.js';
import type { ParseResult } from './types.js';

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
        units: splitMarkdown(await readFile(filePath, 'utf8')),
        pageCount: 1,
        warnings: [],
      };
    default:
      throw new Error(`Unsupported file type: ${ext}`);
  }
}
