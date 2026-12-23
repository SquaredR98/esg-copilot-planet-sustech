/**
 * What: card "Test results" for the chosen model: its newest run's scores
 *   next to the base model's, then every question with its mark.
 * Used by: ModelsPage (shown once a row's Results button is clicked).
 * Data: hooks/use-test-runs (for the model and for 'base').
 *
 * While a run is going it says so and fills in when the run ends.
 */
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useTestRuns } from '../hooks/use-test-runs';
import type { TestRun } from '../models.types';
import { QuestionResults } from './QuestionResults';
import { ScoreComparison } from './ScoreComparison';

export function TestResultsCard({ modelId }: { modelId: string }) {
  const runs = useTestRuns(modelId).data;
  const base = useTestRuns('base').data?.runs[0];
  const run = runs?.runs[0];
  return (
    <Card>
      <CardHeader>
        <CardTitle>Test results: {modelId}</CardTitle>
        <CardDescription>
          {run ? describeRun(run) : 'No test run yet.'}
          {runs?.running && ` Testing ${runs.running} now…`}
        </CardDescription>
      </CardHeader>
      {run && (
        <CardContent className="space-y-6">
          <ScoreComparison
            name={modelId}
            scores={run.scores}
            base={
              base?.testSetVersion === run.testSetVersion
                ? base.scores
                : undefined
            }
          />
          <QuestionResults answers={run.exampleAnswers} />
        </CardContent>
      )}
    </Card>
  );
}

/** '61 questions (test set 3f9c2a1b7d4e), run 23/12/2026, 13:40:12.' */
const describeRun = (run: TestRun) =>
  `${run.scores.questions} questions (test set ${run.testSetVersion}), ` +
  `run ${new Date(run.createdAt).toLocaleString()}.`;
