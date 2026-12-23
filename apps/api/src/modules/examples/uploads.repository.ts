/**
 * What: SQL for uploaded question/answer pairs.
 *   trainablePassages: the passages of a version's files a pair may cite
 *     (own org, 'all_staff' / 'public' only, file not deleted)
 *   questionsOf: the version's questions, normalised (spots duplicates)
 *   insertExamples: saves the new rows and recounts the version
 * Called by: upload-pairs.service.ts. Calls: Drizzle.
 *
 * Example (org01 v3): trainablePassages(['f_908e9356ce0d', …], 'org01')
 *   -> [{ id: 'p_…', fileName: 'ESG_Data_Collection_SOP.pdf',
 *         pageStart: 5, pageEnd: 5, text: 'Evidence files and …' }, …]
 */
import { and, eq, inArray, sql } from 'drizzle-orm';
import {
  normaliseQuestion,
  TRAINABLE_GROUPS,
  withoutInstructionSentences,
} from '@esg/shared';
import {
  datasetVersion,
  db,
  passage,
  sourceFile,
  trainingExample,
} from '@esg/shared/db';
import type { Candidate } from './check-pair.js';

export type ExampleRow = typeof trainingExample.$inferInsert;

/** Planted instructions are cut out, so a pair can never quote one. */
export async function trainablePassages(
  fileIds: string[],
  customerId: string,
): Promise<Candidate[]> {
  if (!fileIds.length) return [];
  const rows = await db()
    .select({
      id: passage.id,
      text: passage.text,
      fileId: passage.fileId,
      fileName: sourceFile.fileName,
      pageStart: passage.pageStart,
      pageEnd: passage.pageEnd,
    })
    .from(passage)
    .innerJoin(sourceFile, eq(sourceFile.id, passage.fileId))
    .where(
      and(
        inArray(passage.fileId, fileIds),
        eq(passage.customerId, customerId),
        inArray(passage.accessGroup, TRAINABLE_GROUPS),
        eq(sourceFile.deleted, false),
      ),
    );
  return rows.map((r) => ({ ...r, text: withoutInstructionSentences(r.text) }));
}

export async function questionsOf(versionId: string) {
  const rows = await db()
    .select({ question: trainingExample.question })
    .from(trainingExample)
    .where(eq(trainingExample.datasetVersionId, versionId));
  return new Set(rows.map((r) => normaliseQuestion(r.question)));
}

export async function insertExamples(versionId: string, rows: ExampleRow[]) {
  if (!rows.length) return;
  await db().insert(trainingExample).values(rows);
  await db()
    .update(datasetVersion)
    .set({
      exampleCount: sql`(select count(*)::int from ${trainingExample}
        where ${trainingExample.datasetVersionId} = ${versionId})`,
    })
    .where(eq(datasetVersion.id, versionId));
}
