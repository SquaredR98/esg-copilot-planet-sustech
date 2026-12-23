/**
 * What: everything training needs and produces.
 *   training_example  question + the exact prompt and reply the model
 *                     learns; reviewed on the Examples page
 *   training_job      one run on the GPU PC (queued -> running -> …)
 *   model_version     a trained add-on (e.g. 'org01-esg-v1') or the shared
 *                     'base' model; one per org is 'published' for chat
 *   test_run          scores of a model on the test split
 *
 * Real (org01 v3): 40 examples (29 qa, 7 not_found, 4 refuse; 35 train /
 *   5 test); no job yet; only 'base' (shared, published).
 */
import {
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import { createdAt, id } from './columns.js';
import { datasetVersion } from './data.js';

export const trainingExample = pgTable(
  'training_example',
  {
    id: text('id').primaryKey().$defaultFn(id('ex')),
    datasetVersionId: text('dataset_version_id')
      .notNull()
      .references(() => datasetVersion.id),
    customerId: text('customer_id').notNull(),
    question: text('question').notNull(),
    answer: text('answer').notNull(),
    sourceFileId: text('source_file_id'),
    passageId: text('passage_id'),
    page: integer('page'),
    quote: text('quote'),
    kind: text('kind', {
      enum: ['qa', 'not_found', 'clarify', 'refuse', 'injection'],
    })
      .default('qa')
      .notNull(),
    origin: text('origin', { enum: ['generated', 'uploaded', 'feedback'] })
      .default('generated')
      .notNull(),
    status: text('status', { enum: ['kept', 'removed', 'approved'] })
      .default('kept')
      .notNull(),
    split: text('split', { enum: ['train', 'test'] })
      .default('train')
      .notNull(),
    /**
     * The example rendered with the PRODUCTION prompt (system rules + <sources>
     * + question), built by Node from prompts.ts. The Python trainer uses it
     * as-is, so the prompt is defined in one place.
     */
    prompt: jsonb('prompt').$type<{ role: string; content: string }[]>(),
    /** The exact reply the model learns (JSON string, see examples.ts). */
    target: text('target'),
    /** Passages shown as sources, in order: rebuilds the prompt on edit. */
    contextIds: jsonb('context_ids').$type<string[]>().default([]).notNull(),
    /** Which source (1-based) proves the answer; null for non-qa kinds. */
    sourceNo: integer('source_no'),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.datasetVersionId), index().on(t.customerId)],
);

/**
 * Also the contract with the Python trainer on the GPU PC: it claims rows with
 * status='queued' (FOR UPDATE SKIP LOCKED), and writes progress, loss and
 * results back.
 */
export const trainingJob = pgTable(
  'training_job',
  {
    id: text('id').primaryKey().$defaultFn(id('tj')),
    customerId: text('customer_id').notNull(),
    datasetVersionId: text('dataset_version_id')
      .notNull()
      .references(() => datasetVersion.id),
    // Hugging Face id used for training
    baseModel: text('base_model').notNull(),
    preset: text('preset', { enum: ['quick', 'standard'] }).notNull(),
    settings: jsonb('settings')
      .$type<Record<string, unknown>>()
      .default({})
      .notNull(),
    codeVersion: text('code_version'),
    idempotencyKey: text('idempotency_key').unique(),
    status: text('status', {
      enum: ['queued', 'running', 'succeeded', 'failed', 'cancelled'],
    })
      .default('queued')
      .notNull(),
    progress: doublePrecision('progress').default(0).notNull(),
    lossHistory: jsonb('loss_history')
      .$type<{ step: number; loss: number }[]>()
      .default([])
      .notNull(),
    logs: text('logs').default('').notNull(),
    checkpointUri: text('checkpoint_uri'),
    gpu: text('gpu'),
    costUsd: doublePrecision('cost_usd').default(0).notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.customerId), index().on(t.status)],
);

export const modelVersion = pgTable(
  'model_version',
  {
    // e.g. org01-esg-v3 — also the Ollama model name
    id: text('id').primaryKey(),
    customerId: text('customer_id').notNull(),
    jobId: text('job_id'),
    baseModel: text('base_model').notNull(), // Ollama tag of the base
    datasetVersionId: text('dataset_version_id'),
    addonUri: text('addon_uri'), // null = base model only
    sha256: text('sha256'),
    scores: jsonb('scores')
      .$type<Record<string, number>>()
      .default({})
      .notNull(),
    status: text('status', { enum: ['draft', 'published', 'retired'] })
      .default('draft')
      .notNull(),
    publishedBy: text('published_by'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    overrideReason: text('override_reason'),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.customerId)],
);

export const testRun = pgTable('test_run', {
  id: text('id').primaryKey().$defaultFn(id('tr')),
  modelVersionId: text('model_version_id').notNull(),
  testSetVersion: text('test_set_version').notNull(),
  scores: jsonb('scores').$type<Record<string, number>>().default({}).notNull(),
  exampleAnswers: jsonb('example_answers')
    .$type<unknown[]>()
    .default([])
    .notNull(),
  createdAt: createdAt(),
});
