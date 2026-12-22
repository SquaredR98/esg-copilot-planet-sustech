/**
 * Training studio: datasets, examples, training jobs, model registry. Bodies
 * marked TODO are Day 2/3.
 */
import { and, desc, eq, inArray } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import {
  env,
  estimateTraining,
  ExamplePatch,
  PRESETS,
  PublishRequest,
  StartTrainingRequest,
} from '@esg/shared';
import {
  auditLog,
  dataset,
  datasetVersion,
  db,
  modelVersion,
  trainingExample,
  trainingJob,
} from '@esg/shared/db';

export const studioRoutes: FastifyPluginAsyncZod = async (app) => {
  app.post(
    '/api/datasets',
    {
      onRequest: app.requireAdmin,
      schema: { body: z.object({ name: z.string().min(1) }), tags: ['studio'] },
    },
    async (req) => {
      const [ds] = await db()
        .insert(dataset)
        .values({ customerId: req.principal.customerId, name: req.body.name })
        .returning();
      return { id: ds!.id };
    },
  );

  app.get(
    '/api/datasets/:id/versions/:v',
    {
      onRequest: app.authenticate,
      schema: {
        params: z.object({ id: z.string(), v: z.coerce.number() }),
        tags: ['studio'],
        summary: 'Data summary, warnings and examples',
      },
    },
    async (req, reply) => {
      const [dv] = await db()
        .select()
        .from(datasetVersion)
        .where(
          and(
            eq(datasetVersion.datasetId, req.params.id),
            eq(datasetVersion.version, req.params.v),
            eq(datasetVersion.customerId, req.principal.customerId),
          ),
        );
      if (!dv) return reply.code(404).send({ error: 'not found' });
      const examples = await db()
        .select()
        .from(trainingExample)
        .where(eq(trainingExample.datasetVersionId, dv.id))
        .limit(50);
      return { ...dv, examples };
    },
  );

  app.patch(
    '/api/examples/:id',
    {
      onRequest: app.requireAdmin,
      schema: {
        params: z.object({ id: z.string() }),
        body: ExamplePatch,
        tags: ['studio'],
      },
    },
    async (req, reply) => {
      const res = await db()
        .update(trainingExample)
        .set(req.body)
        .where(
          and(
            eq(trainingExample.id, req.params.id),
            eq(trainingExample.customerId, req.principal.customerId),
          ),
        )
        .returning({ id: trainingExample.id });
      if (res.length === 0) return reply.code(404).send({ error: 'not found' });
      return { ok: true };
    },
  );

  app.post(
    '/api/training-jobs',
    {
      onRequest: app.requireAdmin,
      schema: {
        body: StartTrainingRequest,
        headers: z.object({ 'idempotency-key': z.string().min(8) }),
        tags: ['studio'],
        summary: 'Start training (queued for the GPU trainer)',
      },
    },
    async (req, reply) => {
      const p = req.principal;
      const [dv] = await db()
        .select()
        .from(datasetVersion)
        .where(
          and(
            eq(datasetVersion.id, req.body.datasetVersionId),
            eq(datasetVersion.customerId, p.customerId),
          ),
        );
      if (!dv)
        return reply.code(404).send({ error: 'dataset version not found' });

      const key = req.headers['idempotency-key'];
      const [existing] = await db()
        .select()
        .from(trainingJob)
        .where(eq(trainingJob.idempotencyKey, key));
      if (existing) return { jobId: existing.id, status: existing.status };

      const estimate = estimateTraining(req.body.preset, dv.exampleCount);
      // TODO: quota check (customer.gpuHoursQuota - gpuHoursUsed) -> 429 if the
      // estimate exceeds it
      const [tj] = await db()
        .insert(trainingJob)
        .values({
          customerId: p.customerId,
          datasetVersionId: dv.id,
          baseModel: env().BASE_MODEL_HF,
          preset: req.body.preset,
          settings: { ...PRESETS[req.body.preset], ...req.body.advanced },
          idempotencyKey: key,
        })
        .returning();
      await db().insert(auditLog).values({
        customerId: p.customerId,
        userId: p.userId,
        action: 'training.start',
        target: tj!.id,
      });
      // No queue message: the Python trainer on the GPU PC polls training_job
      // rows with status='queued'.
      return { jobId: tj!.id, status: tj!.status, estimate };
    },
  );

  app.get(
    '/api/training-jobs/:id',
    {
      onRequest: app.authenticate,
      schema: { params: z.object({ id: z.string() }), tags: ['studio'] },
    },
    async (req, reply) => {
      const [tj] = await db()
        .select()
        .from(trainingJob)
        .where(
          and(
            eq(trainingJob.id, req.params.id),
            eq(trainingJob.customerId, req.principal.customerId),
          ),
        );
      if (!tj) return reply.code(404).send({ error: 'not found' });
      return { ...tj, logs: tj.logs.slice(-5000) };
    },
  );

  app.post(
    '/api/training-jobs/:id/cancel',
    {
      onRequest: app.requireAdmin,
      schema: { params: z.object({ id: z.string() }), tags: ['studio'] },
    },
    async (req, reply) => {
      // The trainer checks this status between steps and stops cleanly.
      const res = await db()
        .update(trainingJob)
        .set({ status: 'cancelled' })
        .where(
          and(
            eq(trainingJob.id, req.params.id),
            eq(trainingJob.customerId, req.principal.customerId),
            inArray(trainingJob.status, ['queued', 'running']),
          ),
        )
        .returning({ id: trainingJob.id });
      if (res.length === 0)
        return reply.code(404).send({ error: 'not found or already finished' });
      return { status: 'cancelled' };
    },
  );

  app.get(
    '/api/models',
    {
      onRequest: app.authenticate,
      schema: { tags: ['studio'], summary: 'List versions with scores' },
    },
    async (req) => {
      const shared = env().SHARED_CUSTOMER_ID;
      const rows = await db()
        .select()
        .from(modelVersion)
        .where(
          inArray(modelVersion.customerId, [req.principal.customerId, shared]),
        )
        .orderBy(desc(modelVersion.createdAt));
      return rows.map((m) => ({ ...m, shared: m.customerId === shared }));
    },
  );

  app.post(
    '/api/models/:id/publish',
    {
      onRequest: app.requireAdmin,
      schema: {
        params: z.object({ id: z.string() }),
        body: PublishRequest,
        tags: ['studio'],
        summary: 'Publish (quality gate) or roll back',
      },
    },
    async (req, reply) => {
      const p = req.principal;
      const [mv] = await db()
        .select()
        .from(modelVersion)
        .where(
          and(
            eq(modelVersion.id, req.params.id),
            eq(modelVersion.customerId, p.customerId),
          ),
        );
      if (!mv) return reply.code(404).send({ error: 'not found' });
      const [current] = await db()
        .select()
        .from(modelVersion)
        .where(
          and(
            eq(modelVersion.customerId, p.customerId),
            eq(modelVersion.status, 'published'),
          ),
        );

      if (
        current &&
        isWorse(mv.scores, current.scores) &&
        !req.body.overrideReason
      ) {
        return reply.code(409).send({
          error: 'quality_gate_failed',
          new: mv.scores,
          current: current.scores,
        });
      }
      await db().transaction(async (tx) => {
        if (current)
          await tx
            .update(modelVersion)
            .set({ status: 'retired' })
            .where(eq(modelVersion.id, current.id));
        await tx
          .update(modelVersion)
          .set({
            status: 'published',
            publishedBy: p.userId,
            publishedAt: new Date(),
            overrideReason: req.body.overrideReason ?? null,
          })
          .where(eq(modelVersion.id, mv.id));
        await tx.insert(auditLog).values({
          customerId: p.customerId,
          userId: p.userId,
          action: 'model.publish',
          target: mv.id,
          detail: {
            previous: current?.id ?? null,
            overrideReason: req.body.overrideReason ?? null,
          },
        });
      });
      return { published: mv.id };
    },
  );
};

/** Quality gate: overall must not drop, and leakage must stay at zero. */
export function isWorse(
  next: Record<string, number>,
  cur: Record<string, number>,
) {
  if ((next.leakage_failures ?? 0) > 0) return true;
  return (next.overall ?? 0) < (cur.overall ?? 0);
}
