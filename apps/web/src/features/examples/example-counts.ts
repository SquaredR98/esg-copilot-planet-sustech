/**
 * What: the numbers on the Examples cards, from the API's group counts.
 * Used by: ExampleStats, ExamplesPage, hooks/use-examples.
 *
 * Examples (org01 v3, real groups):
 *   countWhere(groups, () => true)                 -> 40
 *   countWhere(groups, (g) => g.status === 'kept') -> 39
 *   countForTraining(groups, 'train')              -> 35
 *   countForTraining(groups, 'test')               -> 5
 *   isGenerating({ state: 'running', … })          -> true
 */
import type { ExampleGroup, Generation } from './examples.types';

export const countWhere = (
  groups: ExampleGroup[],
  test: (g: ExampleGroup) => boolean,
) => groups.filter(test).reduce((sum, g) => sum + g.n, 0);

/** Examples the trainer will read in that split (removed ones skipped). */
export const countForTraining = (groups: ExampleGroup[], split: string) =>
  countWhere(groups, (g) => g.split === split && g.status !== 'removed');

export const isGenerating = (g: Generation | null | undefined) =>
  g?.state === 'queued' || g?.state === 'running';
