/**
 * What: the shapes the Examples page gets from the API.
 * Used by: everything in features/examples.
 *
 * Example (org01 v3, real): GET /api/versions/dsv_dd2bf7f8d093/examples ->
 *   { rows: [20 examples], total: 40, pageSize: 20,
 *     groups: [{ kind: 'qa', status: 'kept', split: 'train', n: 26 }, …],
 *     generation: { state: 'done', total: 40, done: 41, kept: 39,
 *       dropped: { 'no usable fact': 1, 'answer also in another file': 1 } } }
 */

/** qa = answer with a quote; not_found = source removed; refuse = off topic */
export type Kind = 'qa' | 'not_found' | 'refuse';
/** kept = waiting for review (the database word) */
export type Status = 'kept' | 'approved' | 'removed';

export type Example = {
  id: string;
  question: string;
  answer: string;
  quote: string | null;
  page: number | null;
  sourceNo: number | null; // which numbered source the answer cites
  kind: Kind;
  origin: 'generated' | 'uploaded' | 'feedback';
  status: Status;
  split: 'train' | 'test';
  fileName: string | null;
};

/** Progress of a generation run, written by the worker. */
export type Generation = {
  state: 'queued' | 'running' | 'done' | 'failed';
  total: number;
  done: number;
  kept: number;
  dropped: Record<string, number>; // reason -> count
  error?: string;
};

export type ExampleGroup = {
  kind: Kind;
  status: Status;
  split: string;
  n: number;
};

export type ExamplesResponse = {
  rows: Example[];
  total: number;
  pageSize: number;
  groups: ExampleGroup[];
  generation: Generation | null;
};

/** What the list shows: status tab ('all' or a Status), kind, page. */
export type ExampleFilter = {
  tab: 'all' | Status;
  kind: Kind | '';
  page: number;
};

export type ExampleChange = {
  id: string;
  status?: Status;
  question?: string;
  answer?: string;
};

/** Reply to an upload of Q&A pairs: rows are numbered from 1. */
export type UploadPairsResult = {
  added: number;
  rejected: { row: number; reason: string }[];
};
