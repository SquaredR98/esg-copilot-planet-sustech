/**
 * What: PDF -> one unit per page, using pdf.js (Mozilla's PDF reader).
 * Called by: parse-file.ts.
 *
 * How: for each page, ask pdf.js for its text pieces and join them
 *   (a space between pieces, a newline where pdf.js says a line ends).
 * Example (real): BRSR_Core_Format_2023.pdf -> 8 units; page 1 starts
 *   'Annexure I - Format of BRSR Core\nNo. Attribute Parameter …'
 * A page with no text layer (a scanned image) is skipped with a warning
 *   'page 3: no text layer (scanned?), skipped'. OCR is out of scope.
 * pdf.js only extracts text here; scripts inside a PDF are never run.
 */
import { readFile } from 'node:fs/promises';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { ParseResult } from './types.js';

export async function parsePdf(filePath: string): Promise<ParseResult> {
  const data = new Uint8Array(await readFile(filePath));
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
      res.warnings.push(`page ${i}: no text layer (scanned?), skipped`);
      continue;
    }
    res.units.push({ text, page: i });
  }
  await task.destroy();
  return res;
}
