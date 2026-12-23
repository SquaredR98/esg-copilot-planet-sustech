/**
 * Examples page: start generation, list and review examples. Every query is
 * limited to the customer in the token.
 */
import { and, count, desc, eq, inArray, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import {
  buildMessages,
  buildTarget,
  ExamplePatch,
  GenerateExamplesRequest,
  QUEUES,
} from '@esg/shared';
import {
  auditLog,
  datasetVersion,
  db,
  passage,
  sourceFile,
  toPromptPassage,
  trainingExample,
} from '@esg/shared/db';
import { queue } from '../queue.js';

const PAGE = 20;

export const exampleRoutes: FastifyPluginAsyncZod = async (app) => {
  /** The version, if it belongs to the caller's organisation. */
  const ownVersion = async (id: string, customerId: string) =>
    (
      await db()
        .select()
        .from(datasetVersion)
        .where(
          and(
            eq(datasetVersion.id, id),
            eq(datasetVersion.customerId, customerId),
          ),
        )
    )[0];

  app.post(
    '/api/versions/:versionId/examples/generate',
    {
      onRequest: app.requireAdmin,
      schema: {
        params: z.object({ versionId: z.string() }),
        body: GenerateExamplesRequest,
        tags: ['examples'],
        summary: 'Generate training examples (background job)',
      },
    },
    async (req, reply) => {
      const p = req.principal;
      const v = await ownVersion(req.params.versionId, p.customerId);
      if (!v) return reply.code(404).send({ error: 'version not found' });
      if (v.status !== 'ready')
        return reply
          .code(409)
          .send({ error: 'wait until every file is read (version not ready)' });
      if (v.generation && ['queued', 'running'].includes(v.generation.state))
        return reply.code(409).send({ error: 'already generating' });

      await db()
        .update(datasetVersion)
        .set({
          generation: {
            state: 'queued',
            total: req.body.count,
            done: 0,
            kept: 0,
            dropped: {},
          },
        })
        .where(eq(datasetVersion.id, v.id));
      const jobId = await (
        await queue()
      ).send(
        QUEUES.generateExamples,
        { datasetVersionId: v.id, ...req.body },
        { singletonKey: `examples:${v.id}` },
      );
      await db()
        .insert(auditLog)
        .values({
          customerId: p.customerId,
          userId: p.userId,
          action: 'examples.generate',
          target: v.id,
          detail: { version: v.version, ...req.body },
        });
      return { jobId };
    },
  );

  app.get(
    '/api/versions/:versionId/examples',
    {
      onRequest: app.requireAdmin,
      schema: {
        params: z.object({ versionId: z.string() }),
        querystring: z.object({
          status: z.enum(['kept', 'approved', 'removed']).optional(),
          kind: z.enum(['qa', 'not_found', 'refuse']).optional(),
          page: z.coerce.number().int().min(0).default(0),
        }),
        tags: ['examples'],
        summary: 'Examples (20 a page), counts and generation progress',
      },
    },
    async (req, reply) => {
      const v = await ownVersion(
        req.params.versionId,
        req.principal.customerId,
      );
      if (!v) return reply.code(404).send({ error: 'version not found' });
      const { status, kind, page } = req.query;
      const where = and(
        eq(trainingExample.datasetVersionId, v.id),
        status ? eq(trainingExample.status, status) : undefined,
        kind ? eq(trainingExample.kind, kind) : undefined,
      );
      const rows = await db()
        .select({
          id: trainingExample.id,
          question: trainingExample.question,
          answer: trainingExample.answer,
          quote: trainingExample.quote,
          page: trainingExample.page,
          sourceNo: trainingExample.sourceNo,
          kind: trainingExample.kind,
          status: trainingExample.status,
          split: trainingExample.split,
          fileName: sourceFile.fileName,
        })
        .from(trainingExample)
        .leftJoin(sourceFile, eq(sourceFile.id, trainingExample.sourceFileId))
        .where(where)
        .orderBy(
          // Real questions first, then not found, then off topic
          sql`case ${trainingExample.kind} when 'qa' then 0
            when 'not_found' then 1 else 2 end`,
          desc(trainingExample.createdAt),
        )
        .limit(PAGE)
        .offset(page * PAGE);
      const [{ n }] = (await db()
        .select({ n: count() })
        .from(trainingExample)
        .where(where)) as [{ n: number }];

      // Counts for the cards, over the whole version (not the filter).
      const groups = await db()
        .select({
          kind: trainingExample.kind,
          status: trainingExample.status,
          split: trainingExample.split,
          n: sql<number>`count(*)::int`,
        })
        .from(trainingExample)
        .where(eq(trainingExample.datasetVersionId, v.id))
        .groupBy(
          trainingExample.kind,
          trainingExample.status,
          trainingExample.split,
        );
      return {
        rows,
        total: n,
        pageSize: PAGE,
        groups,
        generation: v.generation,
      };
    },
  );

  app.post(
    '/api/versions/:versionId/examples/approve-all',
    {
      onRequest: app.requireAdmin,
      schema: {
        params: z.object({ versionId: z.string() }),
        tags: ['examples'],
        summary: 'Approve every example still waiting for review',
      },
    },
    async (req, reply) => {
      const p = req.principal;
      const v = await ownVersion(req.params.versionId, p.customerId);
      if (!v) return reply.code(404).send({ error: 'version not found' });
      const res = await db()
        .update(trainingExample)
        .set({ status: 'approved' })
        .where(
          and(
            eq(trainingExample.datasetVersionId, v.id),
            eq(trainingExample.status, 'kept'),
          ),
        )
        .returning({ id: trainingExample.id });
      await db()
        .insert(auditLog)
        .values({
          customerId: p.customerId,
          userId: p.userId,
          action: 'examples.approve_all',
          target: v.id,
          detail: { count: res.length },
        });
      return { approved: res.length };
    },
  );

  app.patch(
    '/api/examples/:id',
    {
      onRequest: app.requireAdmin,
      schema: {
        params: z.object({ id: z.string() }),
        body: ExamplePatch,
        tags: ['examples'],
        summary: 'Edit, approve or remove one example',
      },
    },
    async (req, reply) => {
      const p = req.principal;
      const [ex] = await db()
        .select()
        .from(trainingExample)
        .where(
          and(
            eq(trainingExample.id, req.params.id),
            eq(trainingExample.customerId, p.customerId),
          ),
        );
      if (!ex) return reply.code(404).send({ error: 'not found' });

      const question = req.body.question ?? ex.question;
      const answer = req.body.answer ?? ex.answer;
      const changes: Partial<typeof trainingExample.$inferInsert> = {
        status: req.body.status,
      };
      // Edited text -> rebuild what the trainer reads, with the same sources.
      if (question !== ex.question || answer !== ex.answer) {
        const ctx = ex.contextIds.length
          ? await db()
              .select({ passage, file: sourceFile, score: sql<number>`0` })
              .from(passage)
              .innerJoin(sourceFile, eq(sourceFile.id, passage.fileId))
              .where(inArray(passage.id, ex.contextIds))
          : [];
        const ordered = ex.contextIds
          .map((id) => ctx.find((c) => c.passage.id === id))
          .filter((c) => c !== undefined);
        Object.assign(changes, {
          question,
          answer,
          prompt: buildMessages(question, ordered.map(toPromptPassage)),
          target: buildTarget({
            kind: ex.kind,
            answer,
            sourceNo: ex.sourceNo,
            quote: ex.quote,
          }),
        });
        await db().insert(auditLog).values({
          customerId: p.customerId,
          userId: p.userId,
          action: 'example.edit',
          target: ex.id,
        });
      }
      await db()
        .update(trainingExample)
        .set(changes)
        .where(eq(trainingExample.id, ex.id));
      return { ok: true };
    },
  );
};
