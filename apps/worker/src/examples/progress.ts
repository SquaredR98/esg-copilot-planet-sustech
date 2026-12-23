/**
 * What: the live progress of one generation, saved on the dataset version
 *   after every try, so the Examples page can show a moving bar.
 * Used by: generate-examples.ts and every make-*.ts step.
 *
 * Example (real, org01 v3, asked for 40 on 23 Dec):
 *   { state: 'done', total: 40, done: 41, kept: 39,
 *     dropped: { 'no usable fact': 1, 'answer also in another file': 1 } }
 *   done counts tries, so it can pass total when spares were needed.
 */
import { eq } from 'drizzle-orm';
import { datasetVersion, db, type Generation } from '@esg/shared/db';

export type Progress = ReturnType<typeof startProgress>;

export function startProgress(versionId: string, total: number) {
  const g: Generation = {
    state: 'running',
    total,
    done: 0,
    kept: 0,
    dropped: {},
    startedAt: new Date().toISOString(),
  };
  const save = () =>
    db()
      .update(datasetVersion)
      .set({ generation: { ...g } })
      .where(eq(datasetVersion.id, versionId));
  return {
    g,
    save,
    tried: () => void g.done++,
    kept: () => void g.kept++,
    drop: (reason: string) => {
      g.dropped[reason] = (g.dropped[reason] ?? 0) + 1;
    },
    finish: () => {
      g.state = 'done';
      g.finishedAt = new Date().toISOString();
      return save();
    },
  };
}
