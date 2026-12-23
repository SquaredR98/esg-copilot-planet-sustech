/**
 * Data model (assignment section 3.7) + customer/user and audit log. Every
 * customer-owned table carries customer_id; every query must filter on it. The
 * background job queue is pg-boss, which creates its own tables (schema
 * "pgboss").
 */
import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
  vector,
} from 'drizzle-orm/pg-core';

const EMBED_DIM = Number(process.env.EMBED_DIM ?? 768);
const id = (prefix: string) => () =>
  `${prefix}_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
const createdAt = () =>
  timestamp('created_at', { withTimezone: true }).defaultNow().notNull();

// --- Tenancy & users ---------------------------------------------------------

export const customer = pgTable('customer', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  gpuHoursQuota: doublePrecision('gpu_hours_quota').default(5).notNull(),
  gpuHoursUsed: doublePrecision('gpu_hours_used').default(0).notNull(),
  createdAt: createdAt(),
});

export const appUser = pgTable('app_user', {
  id: text('id').primaryKey().$defaultFn(id('u')),
  customerId: text('customer_id')
    .notNull()
    .references(() => customer.id),
  email: text('email').notNull().unique(),
  role: text('role', { enum: ['admin', 'analyst'] }).notNull(),
  accessGroups: jsonb('access_groups')
    .$type<string[]>()
    .default(['all_staff'])
    .notNull(),
  // scrypt hash (packages/shared/src/password.ts); null = can't log in with a
  // password (e.g. a future OIDC-only user)
  passwordHash: text('password_hash'),
  createdAt: createdAt(),
});

/** Progress of "generate examples" for one dataset version. */
export type Generation = {
  state: 'queued' | 'running' | 'done' | 'failed';
  total: number; // examples asked for
  done: number; // passages / questions tried so far
  kept: number;
  dropped: Record<string, number>; // reason -> count
  error?: string;
  startedAt?: string;
  finishedAt?: string;
};

/** What reading one file found. Versions add these up. */
export type FileSummary = {
  pages?: number;
  passages?: number;
  masked?: Record<string, number>; // e.g. { email: 3, phone: 1 }
  warnings?: string[];
  error?: string;
};

// --- Data --------------------------------------------------------------------

export const dataset = pgTable(
  'dataset',
  {
    id: text('id').primaryKey().$defaultFn(id('ds')),
    customerId: text('customer_id')
      .notNull()
      .references(() => customer.id),
    name: text('name').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.customerId)],
);

export const datasetVersion = pgTable(
  'dataset_version',
  {
    id: text('id').primaryKey().$defaultFn(id('dsv')),
    datasetId: text('dataset_id')
      .notNull()
      .references(() => dataset.id),
    customerId: text('customer_id').notNull(),
    version: integer('version').notNull(),
    fileIds: jsonb('file_ids').$type<string[]>().default([]).notNull(),
    exampleCount: integer('example_count').default(0).notNull(),
    /** pages read, scanned pages skipped, masked counts, warnings */
    summary: jsonb('summary')
      .$type<Record<string, unknown>>()
      .default({})
      .notNull(),
    status: text('status', {
      enum: ['processing', 'ready', 'failed', 'deleted'],
    })
      .default('processing')
      .notNull(),
    /** Example generation progress, written by the worker. */
    generation: jsonb('generation').$type<Generation>(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.customerId), uniqueIndex().on(t.datasetId, t.version)],
);

export const sourceFile = pgTable(
  'source_file',
  {
    id: text('id').primaryKey().$defaultFn(id('f')),
    customerId: text('customer_id').notNull(),
    fileName: text('file_name').notNull(),
    sha256: text('sha256').notNull(),
    mimeType: text('mime_type').notNull(),
    pageCount: integer('page_count').default(0).notNull(),
    storageUri: text('storage_uri').notNull(),
    accessGroup: text('access_group').default('all_staff').notNull(),
    uploadedBy: text('uploaded_by'),
    deleted: boolean('deleted').default(false).notNull(),
    // Set by the worker: processing -> ready (or failed after retries)
    status: text('status', { enum: ['processing', 'ready', 'failed'] })
      .default('processing')
      .notNull(),
    /** pages, passages, masked counts, warnings (see FileSummary) */
    summary: jsonb('summary').$type<FileSummary>().default({}).notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('uq_file_customer_sha').on(t.customerId, t.sha256)],
);

export const passage = pgTable(
  'passage',
  {
    id: text('id').primaryKey().$defaultFn(id('p')),
    fileId: text('file_id')
      .notNull()
      .references(() => sourceFile.id),
    // denormalised so search can filter without a join
    customerId: text('customer_id').notNull(),
    accessGroup: text('access_group').default('all_staff').notNull(),
    pageStart: integer('page_start'),
    pageEnd: integer('page_end'),
    section: text('section'),
    sheet: text('sheet'),
    rows: text('rows'),
    text: text('text').notNull(),
    embedding: vector('embedding', { dimensions: EMBED_DIM }),
  },
  (t) => [
    index().on(t.customerId, t.accessGroup),
    index('passage_embedding_hnsw').using(
      'hnsw',
      t.embedding.op('vector_cosine_ops'),
    ),
    // Keyword search (exact terms like "Principle 6"); same expression as
    // search.ts so Postgres uses this index.
    index('passage_text_fts').using(
      'gin',
      sql`to_tsvector('english', ${t.text})`,
    ),
  ],
);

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

// --- Training & models -------------------------------------------------------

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

// --- Chat --------------------------------------------------------------------

export const conversation = pgTable(
  'conversation',
  {
    id: text('id').primaryKey().$defaultFn(id('c')),
    userId: text('user_id').notNull(),
    customerId: text('customer_id').notNull(),
    modelVersionId: text('model_version_id').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.customerId, t.userId)],
);

export const message = pgTable(
  'message',
  {
    id: text('id').primaryKey().$defaultFn(id('m')),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversation.id),
    customerId: text('customer_id').notNull(),
    role: text('role', { enum: ['user', 'assistant'] }).notNull(),
    content: text('content').notNull(),
    status: text('status'),
    /**
     * request id, model version, sources found, checks, helper calls, timings
     */
    trace: jsonb('trace')
      .$type<Record<string, unknown>>()
      .default({})
      .notNull(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.conversationId)],
);

export const answerSource = pgTable(
  'answer_source',
  {
    messageId: text('message_id')
      .notNull()
      .references(() => message.id),
    sourceNo: integer('source_no').notNull(),
    passageId: text('passage_id').notNull(),
    quote: text('quote').notNull(),
    checked: boolean('checked').default(false).notNull(),
  },
  (t) => [primaryKey({ columns: [t.messageId, t.sourceNo] })],
);

export const feedback = pgTable('feedback', {
  id: text('id').primaryKey().$defaultFn(id('fb')),
  messageId: text('message_id')
    .notNull()
    .references(() => message.id),
  userId: text('user_id').notNull(),
  customerId: text('customer_id').notNull(),
  rating: integer('rating').notNull(), // +1 / -1
  reason: text('reason'),
  usedForTraining: boolean('used_for_training').default(false).notNull(),
  createdAt: createdAt(),
});

/**
 * Append-only: the app never UPDATEs or DELETEs here (enforce with a DB role in
 * production).
 */
export const auditLog = pgTable(
  'audit_log',
  {
    id: serial('id').primaryKey(),
    customerId: text('customer_id').notNull(),
    userId: text('user_id'),
    action: text('action').notNull(),
    target: text('target'),
    detail: jsonb('detail')
      .$type<Record<string, unknown>>()
      .default({})
      .notNull(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.customerId, t.createdAt)],
);
