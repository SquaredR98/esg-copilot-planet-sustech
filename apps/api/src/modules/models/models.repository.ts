/**
 * What: SQL for model versions (table model_version).
 * Called by: models.service.ts, publish.service.ts.
 * Calls: Drizzle.
 *
 * Example (23 Dec 2026, before the first training run):
 *   listModels(['org01', 'shared']) -> [{ id: 'base', customerId: 'shared',
 *     status: 'published', scores: {} }]   (the untuned Qwen2.5-1.5B)
 *
 * Status: draft (made by the trainer) -> published (chat uses it) ->
 * retired (replaced by a newer one; publish it again to roll back).
 */
import { and, desc, eq, inArray } from 'drizzle-orm';
import { db, modelVersion } from '@esg/shared/db';

const mv = modelVersion;

export function listModels(customerIds: string[]) {
  return db()
    .select()
    .from(mv)
    .where(inArray(mv.customerId, customerIds))
    .orderBy(desc(mv.createdAt));
}

export async function findOwnModel(id: string, customerId: string) {
  const [row] = await db()
    .select()
    .from(mv)
    .where(and(eq(mv.id, id), eq(mv.customerId, customerId)));
  return row;
}

export async function findPublished(customerId: string) {
  const [row] = await db()
    .select()
    .from(mv)
    .where(and(eq(mv.customerId, customerId), eq(mv.status, 'published')));
  return row;
}

/** In one transaction: retire the current one, publish the new one. */
export async function swapPublished(
  next: { id: string; publishedBy: string; overrideReason: string | null },
  currentId: string | undefined,
) {
  await db().transaction(async (tx) => {
    if (currentId)
      await tx
        .update(mv)
        .set({ status: 'retired' })
        .where(eq(mv.id, currentId));
    await tx
      .update(mv)
      .set({
        status: 'published',
        publishedBy: next.publishedBy,
        publishedAt: new Date(),
        overrideReason: next.overrideReason,
      })
      .where(eq(mv.id, next.id));
  });
}
