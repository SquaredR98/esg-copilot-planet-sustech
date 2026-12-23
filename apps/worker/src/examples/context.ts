/**
 * What: what every generation step shares: the version, who may see the
 *   passages, the progress counter, and the common fields of a new row.
 * Built by: generate-examples.ts. Read by: make-qa / make-not-found /
 *   make-refuse.ts.
 */
import { splitFor, type ExampleKind } from '@esg/shared';
import type { datasetVersion, trainingExample } from '@esg/shared/db';
import type { Progress } from './progress.js';

export type ExampleRow = typeof trainingExample.$inferInsert;

export interface GenContext {
  version: typeof datasetVersion.$inferSelect;
  /** Search scope: this org, trainable groups only (see passage-pool.ts). */
  scope: { customerId: string; accessGroups: string[] };
  progress: Progress;
  /** Normalised questions already in this version: no duplicates. */
  seen: Set<string>;
}

/** Fields every generated example has. split: ~1 in 10 goes to 'test'. */
export const baseRow = (ctx: GenContext, kind: ExampleKind, q: string) => ({
  datasetVersionId: ctx.version.id,
  customerId: ctx.version.customerId,
  kind,
  question: q,
  origin: 'generated' as const,
  split: splitFor(q),
});
