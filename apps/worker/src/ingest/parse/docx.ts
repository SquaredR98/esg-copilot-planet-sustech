/**
 * What: Word (.docx) -> units of paragraphs, each with its page and heading.
 * Called by: parse-file.ts.
 *
 * How: a .docx is a zip; the text is in word/document.xml as <w:p>
 *   paragraphs. Word has no fixed pages, but it saves
 *   <w:lastRenderedPageBreak/> where pages broke the last time it showed
 *   the file, plus explicit page breaks; both are counted. A paragraph with
 *   a Heading style becomes the `section` of the text after it.
 * Example: 'Energy' (Heading1), 'Diesel: 41,500 L', <page break>,
 *   'Water: 9,800 kL' -> [{ page: 1, section: 'Energy',
 *   text: 'Energy\nDiesel: 41,500 L' }, { page: 2, section: 'Energy',
 *   text: 'Water: 9,800 kL' }]
 * Neither kind of marker -> warning 'page numbers approximate'. (The
 *   starter .docx files use hard page breaks, so their pages are exact.)
 */
import { readFile } from 'node:fs/promises';
import JSZip from 'jszip';
import type { ParseResult } from './types.js';

const PAGE_BREAK = /<w:lastRenderedPageBreak\/>|<w:br w:type="page"\/>/g;
const HEADING = /<w:pStyle w:val="Heading\d?"/i;

export async function parseDocx(filePath: string): Promise<ParseResult> {
  const zip = await JSZip.loadAsync(await readFile(filePath));
  const xml = (await zip.file('word/document.xml')?.async('string')) ?? '';
  const res = readParagraphs(xml.match(/<w:p[ >][\s\S]*?<\/w:p>/g) ?? []);
  if (!/lastRenderedPageBreak|<w:br w:type="page"\/>/.test(xml))
    res.warnings.push(
      'docx has no saved page markers; page numbers approximate',
    );
  return res;
}

/** Groups paragraphs into units; a new unit starts at a page or heading. */
function readParagraphs(paragraphs: string[]): ParseResult {
  const res: ParseResult = { units: [], pageCount: 1, warnings: [] };
  let page = 1;
  let section: string | undefined;
  let buf: string[] = [];
  const flush = () => {
    if (buf.length) res.units.push({ text: buf.join('\n'), page, section });
    buf = [];
  };
  for (const para of paragraphs) {
    const breaks = (para.match(PAGE_BREAK) ?? []).length;
    if (breaks) {
      flush();
      page += breaks;
    }
    const text = paragraphText(para);
    if (!text.trim()) continue;
    if (HEADING.test(para)) {
      flush();
      section = text.trim();
    }
    buf.push(text);
  }
  flush();
  res.pageCount = page;
  return res;
}

/** '<w:t>Diesel: 41,500 &amp; more</w:t>' -> 'Diesel: 41,500 & more' */
const paragraphText = (para: string) =>
  [...para.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)]
    .map((m) => decodeXml(m[1]!))
    .join('');

function decodeXml(s: string) {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}
