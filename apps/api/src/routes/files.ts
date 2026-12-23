import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { and, eq, inArray, or } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { env, QUEUES } from '@esg/shared';
import {
  auditLog,
  createVersion,
  dataset,
  db,
  latestVersion,
  sourceFile,
} from '@esg/shared/db';
import { queue } from '../queue.js';

const ALLOWED_EXT = new Set([
  '.pdf',
  '.docx',
  '.xlsx',
  '.csv',
  '.md',
  '.txt',
  '.jsonl',
]);
// Magic bytes: the extension alone is not trusted
const MAGIC: Record<string, Buffer> = {
  '.pdf': Buffer.from('%PDF'),
  '.docx': Buffer.from([0x50, 0x4b, 0x03, 0x04]),
  '.xlsx': Buffer.from([0x50, 0x4b, 0x03, 0x04]),
};

export const fileRoutes: FastifyPluginAsyncZod = async (app) => {
  app.post(
    '/api/datasets/:datasetId/files',
    {
      onRequest: app.requireAdmin,
      schema: {
        params: z.object({ datasetId: z.string() }),
        tags: ['files'],
        summary: 'Upload a file (returns processing job id)',
      },
    },
    async (req, reply) => {
      const p = req.principal;
      const [ds] = await db()
        .select()
        .from(dataset)
        .where(
          and(
            eq(dataset.id, req.params.datasetId),
            eq(dataset.customerId, p.customerId),
          ),
        );
      // 404 not 403: don't reveal that the dataset exists
      if (!ds) return reply.code(404).send({ error: 'dataset not found' });

      const part = await req.file({
        limits: { fileSize: env().MAX_UPLOAD_MB * 1024 * 1024 },
      });
      if (!part) return reply.code(400).send({ error: 'no file' });
      const fileName = path.basename(part.filename);
      const ext = path.extname(fileName).toLowerCase();
      if (!ALLOWED_EXT.has(ext))
        return reply.code(415).send({ error: `unsupported type ${ext}` });

      const data = await part.toBuffer(); // throws 413 past the size limit
      const magic = MAGIC[ext];
      if (magic && !data.subarray(0, magic.length).equals(magic)) {
        return reply
          .code(415)
          .send({ error: 'file content does not match extension' });
      }
      // TODO: virus scan hook (e.g. ClamAV) before the file becomes visible
      const accessGroup =
        (part.fields.accessGroup as { value?: string } | undefined)?.value ??
        'all_staff';

      const sha256 = createHash('sha256').update(data).digest('hex');
      const [existing] = await db()
        .select()
        .from(sourceFile)
        .where(
          and(
            eq(sourceFile.customerId, p.customerId),
            eq(sourceFile.sha256, sha256),
          ),
        );
      if (existing && !existing.deleted)
        // identical upload does nothing: no new file, no new version
        return { fileId: existing.id, duplicate: true, jobId: null };

      // Stored under a server-generated name; the user's file name is only
      // metadata
      const dest = path.join(env().UPLOAD_DIR, p.customerId, `${sha256}${ext}`);
      await mkdir(path.dirname(dest), { recursive: true });
      await writeFile(dest, data);

      const values = {
        customerId: p.customerId,
        fileName,
        sha256,
        mimeType: part.mimetype,
        storageUri: dest,
        accessGroup,
        uploadedBy: p.userId,
        deleted: false,
        status: 'processing' as const,
        summary: {},
      };
      // A file deleted earlier and uploaded again comes back as the same row
      // (one row per customer + content).
      const [f] = existing
        ? await db()
            .update(sourceFile)
            .set(values)
            .where(eq(sourceFile.id, existing.id))
            .returning()
        : await db().insert(sourceFile).values(values).returning();

      // Every upload = a new version: the previous files + this one.
      const prev = await latestVersion(ds.id);
      const v = await createVersion(ds.id, p.customerId, [
        ...(prev?.fileIds ?? []),
        f!.id,
      ]);
      await db()
        .insert(auditLog)
        .values({
          customerId: p.customerId,
          userId: p.userId,
          action: 'file.upload',
          target: f!.id,
          detail: { fileName, sha256, version: v.version },
        });
      const jobId = await (
        await queue()
      ).send(
        QUEUES.ingest,
        { fileId: f!.id, datasetId: ds.id },
        { singletonKey: `ingest:${f!.id}` },
      );
      return { fileId: f!.id, duplicate: false, jobId, version: v.version };
    },
  );

  app.get(
    '/api/files/:fileId/view',
    {
      onRequest: app.authenticate,
      schema: {
        params: z.object({ fileId: z.string() }),
        querystring: z.object({
          page: z.coerce.number().optional(),
          sheet: z.string().optional(),
          row: z.string().optional(),
        }),
        tags: ['files'],
        summary:
          'Open a source file (the web viewer jumps to the cited page/row)',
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
            eq(sourceFile.deleted, false),
            or(
              eq(sourceFile.customerId, p.customerId),
              eq(sourceFile.customerId, env().SHARED_CUSTOMER_ID),
            ),
            inArray(sourceFile.accessGroup, [...p.accessGroups, 'public']),
          ),
        );
      if (!f) return reply.code(404).send({ error: 'not found' });
      reply.header(
        'Content-Disposition',
        `inline; filename="${encodeURIComponent(f.fileName)}"`,
      );
      reply.header('X-Content-Type-Options', 'nosniff');
      return reply
        .type(f.mimeType || 'application/octet-stream')
        .send(createReadStream(f.storageUri));
    },
  );
};
