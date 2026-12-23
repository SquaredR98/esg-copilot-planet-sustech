/**
 * What: the shapes the Data page gets from the API.
 * Used by: everything in features/data.
 *
 * Example (org01, 23 Dec 2026): GET /api/datasets/ds_61d74b93d4af ->
 *   { dataset: { id: 'ds_61d74b93d4af', name: 'Main' },
 *     current: { version: 3, status: 'ready', summary: { files: 1,
 *       pages: 1, passages: 1, masked: { EMAIL: 1, PHONE: 1 } } },
 *     versions: [v3 ready, v2 ready, v1 deleted],
 *     files: [{ fileName: 'org01-energy-note.md', status: 'ready', … }] }
 */

/** What reading one file found (written by the worker). */
export type FileSummary = {
  pages?: number;
  passages?: number;
  masked?: Record<string, number>; // kind -> count, e.g. { EMAIL: 1 }
  warnings?: string[];
  error?: string;
};

export type SourceFile = {
  id: string;
  fileName: string;
  accessGroup: string;
  pageCount: number;
  status: 'processing' | 'ready' | 'failed';
  summary: FileSummary;
  createdAt: string;
};

/** A file of the shared library, with how many passages it has. */
export type LibraryFile = SourceFile & { passages: number };

/** The per-file summaries of a version, added up. */
export type VersionSummary = {
  files: number;
  processing: number;
  failed: number;
  pages: number;
  passages: number;
  masked: Record<string, number>;
  warnings: { file: string; text: string }[];
};

export type Version = {
  id: string;
  version: number;
  status: 'processing' | 'ready' | 'failed' | 'deleted';
  fileIds: string[];
  summary: Partial<VersionSummary>;
  createdAt: string;
};

export type DatasetDetail = {
  dataset: { id: string; name: string };
  current: Version | null;
  versions: Version[];
  files: SourceFile[];
};

/** One line under the upload box after an upload. */
export type UploadResult = {
  name: string;
  outcome: 'added' | 'duplicate' | 'error';
  detail: string;
};
