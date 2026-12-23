/**
 * What: "Generate examples from version vN": how many, include the shared
 *   library, Generate button, then the progress of the run.
 * Used by: ExamplesPage.
 * Uses: hooks/use-start-generation, GenerateForm, GenerationProgress.
 *
 * Example (org01 v3): pick 40, tick the library, click Generate -> the
 *   button shows "Generating…" until the worker finishes; then "Last run:
 *   kept 39 of 41 tried …".
 * How examples are made: apps/worker/src/examples/generate.ts.
 */
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { isGenerating } from '../example-counts';
import type { Generation } from '../examples.types';
import { useStartGeneration } from '../hooks/use-start-generation';
import { GenerateForm } from './GenerateForm';
import { GenerationProgress } from './GenerationProgress';

export function GenerateCard(props: {
  versionId: string;
  versionNo: number;
  isReady: boolean;
  generation: Generation | null;
}) {
  const start = useStartGeneration(props.versionId);
  const isRunning = isGenerating(props.generation) || start.isPending;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Generate examples from version v{props.versionNo}</CardTitle>
        <CardDescription>
          A larger teacher model writes a question from each passage; the quote
          must pass the same check chat uses, or the example is dropped. Only
          files visible to all staff are used: whatever is trained into the
          model, any user could get out of it. Generating again replaces
          examples you have not approved.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <GenerateForm
          isRunning={isRunning}
          isReady={props.isReady}
          onStart={(body) => start.mutate(body)}
        />
        <p className="text-xs text-muted-foreground">
          Mix: about 70% question &amp; answer, 20% not found, 10% off topic.
          About 1 in 10 go to the test split.
        </p>
        <GenerationProgress g={props.generation} />
      </CardContent>
    </Card>
  );
}
