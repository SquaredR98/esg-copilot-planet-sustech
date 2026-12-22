import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import {
  AskRequest,
  ChatAnswer,
  env,
  FeedbackRequest,
  type ChatMsg,
} from '@esg/shared';
import {
  conversation,
  db,
  feedback,
  message,
  modelVersion,
} from '@esg/shared/db';
import type { Principal } from '../auth.js';
import { answer } from '../chat/pipeline.js';

/**
 * Requested version, else the customer's latest published, else the shared
 * domain model.
 */
async function resolveVersion(p: Principal, versionId?: string) {
  const owners = [p.customerId, env().SHARED_CUSTOMER_ID];
  const rows = await db()
    .select()
    .from(modelVersion)
    .where(
      and(
        inArray(modelVersion.customerId, owners),
        eq(modelVersion.status, 'published'),
        versionId ? eq(modelVersion.id, versionId) : undefined,
      ),
    )
    .orderBy(
      desc(sql`${modelVersion.customerId} = ${p.customerId}`),
      desc(modelVersion.publishedAt),
    )
    .limit(1);
  return rows[0];
}

export const chatRoutes: FastifyPluginAsyncZod = async (app) => {
  app.post(
    '/api/conversations',
    {
      onRequest: app.authenticate,
      schema: {
        body: z.object({ modelVersion: z.string().optional() }).optional(),
        tags: ['chat'],
      },
    },
    async (req, reply) => {
      const mv = await resolveVersion(req.principal, req.body?.modelVersion);
      if (!mv)
        return reply.code(404).send({ error: 'no published model version' });
      const [c] = await db()
        .insert(conversation)
        .values({
          userId: req.principal.userId,
          customerId: req.principal.customerId,
          modelVersionId: mv.id,
        })
        .returning();
      return { conversationId: c!.id, modelVersion: mv.id };
    },
  );

  app.post(
    '/api/conversations/:id/messages',
    {
      onRequest: app.authenticate,
      schema: {
        params: z.object({ id: z.string() }),
        body: AskRequest,
        response: { 200: ChatAnswer, 404: z.object({ error: z.string() }) },
        tags: ['chat'],
        summary: 'Ask a question (answer with verified sources)',
      },
    },
    async (req, reply) => {
      const p = req.principal;
      const [conv] = await db()
        .select()
        .from(conversation)
        .where(
          and(
            eq(conversation.id, req.params.id),
            eq(conversation.customerId, p.customerId),
            eq(conversation.userId, p.userId),
          ),
        );
      if (!conv)
        return reply.code(404).send({ error: 'conversation not found' });

      const mv = await resolveVersion(
        p,
        req.body.modelVersion ?? conv.modelVersionId,
      );
      if (!mv)
        return reply.code(404).send({ error: 'model version not available' });

      const history: ChatMsg[] = (
        await db()
          .select()
          .from(message)
          .where(eq(message.conversationId, conv.id))
          .orderBy(asc(message.createdAt))
      ).map((m) => ({ role: m.role, content: m.content }));

      const started = Date.now();
      const result = await answer({
        principal: p,
        question: req.body.question,
        history,
        requestId: req.id,
        // customer versions are Ollama models named by version id
        modelName: mv.addonUri ? mv.id : mv.baseModel,
        modelVersion: mv.id,
      });

      await db()
        .insert(message)
        .values([
          {
            conversationId: conv.id,
            customerId: p.customerId,
            role: 'user',
            content: req.body.question,
          },
          {
            conversationId: conv.id,
            customerId: p.customerId,
            role: 'assistant',
            content: result.answer,
            status: result.status,
            trace: { ...result, ms: Date.now() - started },
          },
        ]);
      // TODO: SSE streaming variant; persist answer_source rows
      return result;
    },
  );

  app.post(
    '/api/messages/:id/feedback',
    {
      onRequest: app.authenticate,
      schema: {
        params: z.object({ id: z.string() }),
        body: FeedbackRequest,
        tags: ['chat'],
      },
    },
    async (req, reply) => {
      const p = req.principal;
      const [m] = await db()
        .select()
        .from(message)
        .where(
          and(
            eq(message.id, req.params.id),
            eq(message.customerId, p.customerId),
          ),
        );
      if (!m) return reply.code(404).send({ error: 'message not found' });
      await db()
        .insert(feedback)
        .values({
          messageId: m.id,
          userId: p.userId,
          customerId: p.customerId,
          ...req.body,
        });
      return { ok: true };
    },
  );
};
