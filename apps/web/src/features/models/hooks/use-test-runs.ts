/**
 * What: the test runs of one model; asks again every 5 s while a run is
 *   going, so the results card fills in when it finishes.
 * Used by: TestResultsCard, ModelsCard (Run tests button state).
 * Calls: models.api.ts (fetchTestRuns).
 *
 * Example: useTestRuns('org01-esg-v3') -> data { running: null,
 *   runs: [{ scores: { overall: …, leakage_failures: 0, … }, … }] }
 *   useTestRuns(null) -> does not ask (no model chosen)
 */
import { useQuery } from '@tanstack/react-query';
import { fetchTestRuns } from '../models.api';

export const useTestRuns = (id: string | null) =>
  useQuery({
    queryKey: ['test-runs', id],
    queryFn: () => fetchTestRuns(id!),
    enabled: !!id,
    refetchInterval: (q) => (q.state.data?.running ? 5000 : false),
  });
