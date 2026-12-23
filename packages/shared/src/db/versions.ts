/**
 * Dataset versions. A version is a frozen list of files. Every change (upload,
 * delete) makes a NEW version, so a model always points at exactly the data it
 * was trained on.
 */
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from './index.js';
import { datasetVersion, sourceFile } from './schema.js';

export type VersionSummary = {
  files: number;
  processing: number;
  failed: number;
  pages: number;
  passages: number;
  masked: Record<string, number>;
  warnings: { file: string; text: string }[];
};

/** Add up the per-file summaries the worker wrote. */
export async function summarise(fileIds: string[]): Promise<VersionSummary> {
  const files = fileIds.length
    ? await db()
        .select()
        .from(sourceFile)
        .where(inArray(sourceFile.id, fileIds))
    : [];
  const s: VersionSummary = {
    files: files.length,
    processing: 0,
    failed: 0,
    pages: 0,
    passages: 0,
    masked: {},
    warnings: [],
  };
  for (const f of files) {
    if (f.status === 'processing') s.processing++;
    if (f.status === 'failed') s.failed++;
    s.pages += f.summary.pages ?? 0;
    s.passages += f.summary.passages ?? 0;
    for (const [k, n] of Object.entries(f.summary.masked ?? {}))
      s.masked[k] = (s.masked[k] ?? 0) + n;
    for (const w of f.summary.warnings ?? [])
      s.warnings.push({ file: f.fileName, text: w });
    if (f.summary.error)
      s.warnings.push({ file: f.fileName, text: f.summary.error });
  }
  return s;
}

const statusOf = (s: VersionSummary) =>
  s.processing > 0 ? ('processing' as const) : ('ready' as const);

/** Newest version that is not retired, or undefined. */
export async function latestVersion(datasetId: string) {
  const [v] = await db()
    .select()
    .from(datasetVersion)
    .where(
      and(
        eq(datasetVersion.datasetId, datasetId),
        sql`${datasetVersion.status} <> 'deleted'`,
      ),
    )
    .orderBy(desc(datasetVersion.version))
    .limit(1);
  return v;
}

/** New version number = highest so far + 1 (unique index guards races). */
export async function createVersion(
  datasetId: string,
  customerId: string,
  fileIds: string[],
) {
  const [{ max }] = (await db()
    .select({ max: sql<number>`coalesce(max(${datasetVersion.version}), 0)` })
    .from(datasetVersion)
    .where(eq(datasetVersion.datasetId, datasetId))) as [{ max: number }];
  const summary = await summarise(fileIds);
  const [v] = await db()
    .insert(datasetVersion)
    .values({
      datasetId,
      customerId,
      version: Number(max) + 1,
      fileIds,
      summary,
      status: statusOf(summary),
    })
    .returning();
  return v!;
}

/**
 * Called by the worker when a file finishes (or fails, or a retry succeeds):
 * recount every live version that contains it.
 */
export async function refreshVersions(fileId: string) {
  const waiting = await db()
    .select()
    .from(datasetVersion)
    .where(
      and(
        sql`${datasetVersion.status} <> 'deleted'`,
        sql`${datasetVersion.fileIds} @> ${JSON.stringify([fileId])}::jsonb`,
      ),
    );
  for (const v of waiting) {
    const summary = await summarise(v.fileIds);
    await db()
      .update(datasetVersion)
      .set({ summary, status: statusOf(summary) })
      .where(eq(datasetVersion.id, v.id));
  }
}
