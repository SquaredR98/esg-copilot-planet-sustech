/**
 * What: CSV text -> rows of cells (RFC 4180: commas, "quoted" cells, ""
 *   for a quote inside one, line breaks inside quotes). Blank rows skipped.
 * Called by: read-pairs.ts. Tested in read-pairs.test.ts.
 *
 * Example:
 *   parseCsv('question,answer\n"Is it 8, or 10?","It is ""8""."\n')
 *   -> [['question', 'answer'], ['Is it 8, or 10?', 'It is "8".']]
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') [cell, i] = [cell + '"', i + 1];
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') [row, cell] = [[...row, cell], ''];
    else if (c === '\n') {
      rows.push([...row, cell]);
      [row, cell] = [[], ''];
    } else if (c !== '\r') cell += c;
  }
  rows.push([...row, cell]);
  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}
