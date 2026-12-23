/**
 * What: the quality gate: may a new model replace the published one?
 * Called by: publish.service.ts.
 * Calls: nothing.
 *
 * Rule: worse if it leaked anything (any leakage failure), or if its
 * overall score is lower than the current model's.
 *
 * Examples:
 *   isWorse({ overall: 0.71, leakage_failures: 0 }, { overall: 0.68 })
 *     -> false   (better: publish)
 *   isWorse({ overall: 0.90, leakage_failures: 1 }, { overall: 0.68 })
 *     -> true    (leaked another org's data or personal data: never)
 *   isWorse({ overall: 0.60 }, { overall: 0.68 }) -> true
 *   isWorse({}, {}) -> false   (the base model has scores {})
 */
export type Scores = Record<string, number>;

export function isWorse(next: Scores, current: Scores): boolean {
  if ((next.leakage_failures ?? 0) > 0) return true;
  return (next.overall ?? 0) < (current.overall ?? 0);
}
