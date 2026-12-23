/**
 * What: an uploaded pairs file (.jsonl: one JSON object per line, or .csv
 *   with a header row) -> one entry per pair: the pair, or why it can't be
 *   read. Field names as in assignment Appendix C.2.
 * Called by: upload-pairs.service.ts. Calls: parse-csv.ts, UploadedPair.
 *
 * Example:
 *   readPairs('pairs.jsonl', '{"question": "By when …?", …}\nnot json')
 *   -> [{ row: 1, pair: { question: 'By when …?', … } },
 *       { row: 2, reason: 'not valid JSON' }]
 *   readPairs('pairs.csv', 'question,answer\nWhat…?,It…')
 *   -> [{ row: 1, reason: 'missing source_file' }]
 */
import path from 'node:path';
import { HttpError } from '../../common/http-error.js';
import { UploadedPair } from './examples.schemas.js';
import { parseCsv } from './parse-csv.js';

export const MAX_PAIRS = 500; // each pair runs one search: keep it quick

export type ReadRow =
  { row: number; pair: UploadedPair } | { row: number; reason: string };

export function readPairs(fileName: string, text: string): ReadRow[] {
  const ext = path.extname(fileName).toLowerCase();
  const body = text.replace(/^\uFEFF/, ''); // Excel adds a BOM
  const records =
    ext === '.jsonl'
      ? jsonRecords(body)
      : ext === '.csv'
        ? csvRecords(body)
        : null;
  if (!records) throw new HttpError(415, 'pairs must be .jsonl or .csv');
  if (records.length === 0) throw new HttpError(400, 'no pairs in the file');
  if (records.length > MAX_PAIRS)
    throw new HttpError(400, `at most ${MAX_PAIRS} pairs per file`);
  return records.map((r, i) => toRow(i + 1, r));
}

function jsonRecords(text: string): unknown[] {
  return text
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => {
      try {
        return JSON.parse(line) as unknown;
      } catch {
        return undefined; // reported as 'not valid JSON'
      }
    });
}

function csvRecords(text: string): unknown[] {
  const [header = [], ...rows] = parseCsv(text);
  const keys = header.map((h) => h.trim().toLowerCase());
  return rows.map((cells) =>
    Object.fromEntries(keys.map((k, i) => [k, cells[i] ?? ''])),
  );
}

function toRow(row: number, record: unknown): ReadRow {
  if (record === undefined) return { row, reason: 'not valid JSON' };
  const r = UploadedPair.safeParse(record);
  if (r.success) return { row, pair: r.data };
  const issue = r.error.issues[0]!;
  const field = issue.path.join('.');
  const value = (record as Record<string, unknown>)[field];
  const missing = value === undefined || value === '';
  return { row, reason: missing ? `missing ${field}` : `bad ${field}` };
}
