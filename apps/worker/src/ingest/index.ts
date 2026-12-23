/**
 * Ingest: an uploaded file becomes searchable passages.
 *
 *   upload (API) -> queue 'ingest' -> ingestFile(fileId):
 *   1. parse/      file -> units with a location
 *                  PDF: one per page (pdf.js) · Word: paragraphs with page
 *                  and heading · Excel/CSV: one per row · md/txt: one unit
 *   2. clean/      strip-headers-footers: drop lines repeated on most pages
 *   3. make-passages.ts
 *                  chunk-unit: ~1,200-character passages, never across a
 *                  page or row · mask emails, phones, PAN … · drop repeats
 *   4. embed-passages.ts   768 numbers per passage (nomic-embed-text)
 *   5. save-passages.ts    one transaction; file status -> 'ready'
 *
 * Real example: org01-energy-note.md (301 bytes) -> 1 unit (page 1) ->
 *   1 passage, 273 characters, email and phone masked -> embedded -> saved;
 *   the Data page's file row then shows passages 1, masked
 *   "1 email, 1 phone".
 * Not done: OCR (scanned pages are skipped with a warning).
 */
export { ingestFile } from './ingest-file.js';
