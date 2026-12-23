/**
 * What: card "3. Train": pick Quick or Standard, see the estimate, start.
 * Used by: TrainingPage.
 * Data: useDataset (the current version), hooks/use-estimate,
 *   hooks/use-start-training.
 *
 * Start is off while another run is queued or running (one GPU), while
 *   files are still being read, or with fewer usable examples than the
 *   minimum. Real (org01 v11, 23 Dec): "Version 11 · 71 usable examples".
 */
import { Loader2, Play } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useDataset } from '@/features/data';
import { useEstimate } from '../hooks/use-estimate';
import { useStartTraining } from '../hooks/use-start-training';
import type { Preset } from '../training.types';
import { EstimateSummary } from './EstimateSummary';
import { PresetPicker } from './PresetPicker';

export function StartTrainingCard({ hasActiveJob }: { hasActiveJob: boolean }) {
  const [preset, setPreset] = useState<Preset>('quick');
  const version = useDataset().detail?.current ?? null;
  const estimate = useEstimate(version?.id, preset);
  const start = useStartTraining();
  const e = estimate.data;
  const tooFew = !!e && e.trainable < e.minimum;
  const blocker = !version
    ? 'Upload documents on the Data page first.'
    : version.status !== 'ready'
      ? 'Waiting for files to be read.'
      : tooFew
        ? `Only ${e.trainable} usable examples; at least ${e.minimum} are ` +
          'needed. Generate more on the Examples page.'
        : hasActiveJob
          ? 'A run is already queued or running (one GPU).'
          : null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>3. Train</CardTitle>
        <CardDescription>
          Teaches the model your examples (questions it should answer, say
          "not found" to, or refuse). Test examples are kept out.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {version && e && (
          <div className="text-sm">
            Version {version.version} · <b>{e.trainable}</b> usable examples
          </div>
        )}
        <PresetPicker value={preset} onChange={setPreset} />
        {e && <EstimateSummary e={e} />}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            disabled={!!blocker || !e || start.isPending}
            onClick={() =>
              start.mutate({ datasetVersionId: version!.id, preset })
            }
          >
            {start.isPending ? <Loader2 className="animate-spin" /> : <Play />}
            Start training
          </Button>
          {blocker && (
            <span className="text-sm text-muted-foreground">{blocker}</span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
