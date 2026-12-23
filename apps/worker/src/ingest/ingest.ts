/**
 * Ingest: file on disk -> masked, cleaned, de-duplicated, embedded passages.
 */
import { eq } from 'drizzle-orm';
import { embed, maskPii } from '@esg/shared';
import { db, passage, sourceFile } from '@esg/shared/db';
import { chunkUnit, stripHeadersFooters } from './cleaning.js';
import { parseFile } from './parsers.js';

const EMBED_BATCH = 32;

export async function ingestFile(fileId: string) {
  const [file] = await db()
    .select()
    .from(sourceFile)
    .where(eq(sourceFile.id, fileId));
  if (!file) throw new Error(`file ${fileId} not found`);
  if (file.deleted) return null; // deleted before we started: nothing to do

  const parsed = await parseFile(file.storageUri);
  const units = stripHeadersFooters(parsed.units);
  const masked: Record<string, number> = {};
  const seen = new Set<string>();
  const rows: (typeof passage.$inferInsert)[] = [];

  for (const u of units) {
    for (const chunk of chunkUnit(u)) {
      const { text, counts } = maskPii(chunk);
      for (const [k, n] of Object.entries(counts))
        masked[k] = (masked[k] ?? 0) + n;
      const key = text.toLowerCase().replace(/\s+/g, ' ');
      if (key.length < 20 || seen.has(key)) continue; // empty or duplicate
      seen.add(key);
      rows.push({
        fileId: file.id,
        customerId: file.customerId,
        accessGroup: file.accessGroup,
        pageStart: u.page ?? null,
        pageEnd: u.page ?? null,
        section: u.section ?? null,
        sheet: u.sheet ?? null,
        rows: u.row != null ? String(u.row) : null,
        text,
      });
    }
  }

  for (let i = 0; i < rows.length; i += EMBED_BATCH) {
    const batch = rows.slice(i, i + EMBED_BATCH);
    const vectors = await embed(
      batch.map((r) => r.text),
      'document',
    );
    batch.forEach((r, j) => {
      r.embedding = vectors[j];
    });
  }

  const summary = {
    pages: parsed.pageCount,
    passages: rows.length,
    masked,
    warnings: parsed.warnings,
  };
  const saved = await db().transaction(async (tx) => {
    // Lock the file row and look again: it may have been deleted while we
    // were reading/embedding. The API's delete locks the same row first.
    const [now] = await tx
      .select({ deleted: sourceFile.deleted })
      .from(sourceFile)
      .where(eq(sourceFile.id, file.id))
      .for('update');
    if (!now || now.deleted) return false;
    // idempotent: a retried job replaces, never duplicates
    await tx.delete(passage).where(eq(passage.fileId, file.id));
    if (rows.length) await tx.insert(passage).values(rows);
    await tx
      .update(sourceFile)
      .set({ pageCount: parsed.pageCount, status: 'ready', summary })
      .where(eq(sourceFile.id, file.id));
    return true;
  });

  return saved ? summary : null;
}
