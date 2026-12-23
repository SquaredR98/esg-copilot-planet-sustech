/**
 * Data page: datasets, their versions and files, the shared library, and
 * deleting a file. Every query is limited to the customer in the token.
 */
import { unlink } from 'node:fs/promises';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import {
  auditLog,
  createVersion,
  dataset,
  datasetVersion,
  db,
  latestVersion,
  passage,
  sourceFile,
} from '@esg/shared/db';

// Columns safe to send: never the storage path on disk.
const fileColumns = {
  id: sourceFile.id,
  fileName: sourceFile.fileName,
  mimeType: sourceFile.mimeType,
  accessGroup: sourceFile.accessGroup,
  pageCount: sourceFile.pageCount,
  status: sourceFile.status,
  summary: sourceFile.summary,
  createdAt: sourceFile.createdAt,
};

export const dataRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    '/api/datasets',
    { onRequest: app.requireAdmin, schema: { tags: ['data'] } },
    async (req) =>
      db()
        .select()
        .from(dataset)
        .where(eq(dataset.customerId, req.principal.customerId))
        .orderBy(asc(dataset.createdAt)),
  );

  app.get(
    '/api/datasets/:id',
    {
      onRequest: app.requireAdmin,
      schema: {
        params: z.object({ id: z.string() }),
        tags: ['data'],
        summary: 'Dataset with its versions and the current files',
      },
    },
    async (req, reply) => {
      const cid = req.principal.customerId;
      const [ds] = await db()
        .select()
        .from(dataset)
        .where(and(eq(dataset.id, req.params.id), eq(dataset.customerId, cid)));
      if (!ds) return reply.code(404).send({ error: 'dataset not found' });

      const versions = await db()
        .select()
        .from(datasetVersion)
        .where(eq(datasetVersion.datasetId, ds.id))
        .orderBy(desc(datasetVersion.version));
      const current = await latestVersion(ds.id);
      const files = current?.fileIds.length
        ? await db()
            .select(fileColumns)
            .from(sourceFile)
            .where(
              and(
                inArray(sourceFile.id, current.fileIds),
                eq(sourceFile.customerId, cid),
              ),
            )
            .orderBy(desc(sourceFile.createdAt))
        : [];
      return { dataset: ds, current: current ?? null, versions, files };
    },
  );

  app.get(
    '/api/library',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['data'],
        summary: 'Shared ESG library every organisation can ask about',
      },
    },
    async () =>
      db()
        .select({
          ...fileColumns,
          // Plain SQL with table names: inside sql`` drizzle leaves columns
          // unqualified, and "id" would then mean passage.id.
          passages: sql<number>`(select count(*)::int from passage p
            where p.file_id = source_file.id)`,
        })
        .from(sourceFile)
        .where(
          and(
            eq(sourceFile.customerId, 'shared'),
            eq(sourceFile.deleted, false),
          ),
        )
        .orderBy(asc(sourceFile.fileName)),
  );

  app.delete(
    '/api/files/:fileId',
    {
      onRequest: app.requireAdmin,
      schema: {
        params: z.object({ fileId: z.string() }),
        tags: ['data'],
        summary: 'Delete a file: retires every version that used it',
      },
    },
    async (req, reply) => {
      const p = req.principal;
      const [f] = await db()
        .select()
        .from(sourceFile)
        .where(
          and(
            eq(sourceFile.id, req.params.fileId),
            eq(sourceFile.customerId, p.customerId), // never the shared library
            eq(sourceFile.deleted, false),
          ),
        );
      if (!f) return reply.code(404).send({ error: 'file not found' });

      const holding = sql`${datasetVersion.fileIds} @>
        ${JSON.stringify([f.id])}::jsonb`;
      // Latest version of each dataset that holds the file, before retiring.
      const affected = await db()
        .selectDistinct({ datasetId: datasetVersion.datasetId })
        .from(datasetVersion)
        .where(
          and(
            eq(datasetVersion.customerId, p.customerId),
            sql`${datasetVersion.status} <> 'deleted'`,
            holding,
          ),
        );
      const latest = await Promise.all(
        affected.map((a) => latestVersion(a.datasetId)),
      );

      const retired = await db().transaction(async (tx) => {
        // Passages gone = chat can no longer find or cite this file.
        await tx.delete(passage).where(eq(passage.fileId, f.id));
        await tx
          .update(sourceFile)
          .set({ deleted: true })
          .where(eq(sourceFile.id, f.id));
        return tx
          .update(datasetVersion)
          .set({ status: 'deleted' })
          .where(
            and(
              eq(datasetVersion.customerId, p.customerId),
              sql`${datasetVersion.status} <> 'deleted'`,
              holding,
            ),
          )
          .returning({ version: datasetVersion.version });
      });
      await unlink(f.storageUri).catch(() => {}); // bytes off the disk too

      // Each dataset continues from a new version without the file.
      const created = [];
      for (const v of latest) {
        if (!v?.fileIds.includes(f.id)) continue;
        const rest = v.fileIds.filter((id) => id !== f.id);
        created.push(
          (await createVersion(v.datasetId, p.customerId, rest)).version,
        );
      }

      await db()
        .insert(auditLog)
        .values({
          customerId: p.customerId,
          userId: p.userId,
          action: 'file.delete',
          target: f.id,
          detail: {
            fileName: f.fileName,
            retiredVersions: retired.map((r) => r.version),
            newVersions: created,
          },
        });
      return { retiredVersions: retired.map((r) => r.version), created };
    },
  );
};
