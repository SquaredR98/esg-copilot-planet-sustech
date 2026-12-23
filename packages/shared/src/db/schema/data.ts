/**
 * What: uploaded data. A dataset has numbered versions; a version is a set
 *   of files; a file is cut into passages (the text search finds).
 *
 *   dataset 'ds_61d74b93d4af' (org01)
 *     version 3 (current) -> fileIds ['f_908e9356ce0d']
 *       source_file org01-energy-note.md (301 bytes, ready)
 *         passage: 273 characters, page 1, + 768-number embedding
 *   Deleting a file never edits a version: it makes a new version without
 *   it (apps/api/src/modules/data/delete-file.service.ts).
 */
import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  uniqueIndex,
  vector,
} from 'drizzle-orm/pg-core';
import { EMBED_DIM, createdAt, id } from './columns.js';
import { customer } from './people.js';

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
