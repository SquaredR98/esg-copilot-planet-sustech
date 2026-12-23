/**
 * What: the whole ingest of one uploaded file (see index.ts for the story).
 * Called by: worker index.ts (queue 'ingest'), scripts/load-shared.ts.
 *
 * Example (real, org01-energy-note.md, 301 bytes):
 *   ingestFile('f_908e9356ce0d')
 *   -> { pages: 1, passages: 1, masked: { EMAIL: 1, PHONE: 1 },
 *        warnings: [] }   (also stored as the file's summary)
 *   -> null when the file was deleted before or during the read
 */
import { eq } from 'drizzle-orm';
import { db, sourceFile } from '@esg/shared/db';
import { stripHeadersFooters } from './clean/strip-headers-footers.js';
import { embedPassages } from './embed-passages.js';
import { makePassages } from './make-passages.js';
import { parseFile } from './parse/parse-file.js';
import { savePassages } from './save-passages.js';

export async function ingestFile(fileId: string) {
  const [file] = await db()
    .select()
    .from(sourceFile)
    .where(eq(sourceFile.id, fileId));
  if (!file) throw new Error(`file ${fileId} not found`);
  if (file.deleted) return null; // deleted before we started

  const parsed = await parseFile(file.storageUri);
  const units = stripHeadersFooters(parsed.units);
  const { rows, masked } = makePassages(file, units);
  await embedPassages(rows);

  const summary = {
    pages: parsed.pageCount,
    passages: rows.length,
    masked,
    warnings: parsed.warnings,
  };
  return (await savePassages(file.id, rows, summary)) ? summary : null;
}
