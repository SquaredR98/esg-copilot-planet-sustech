/**
 * What: line chart of training loss per step. Loss is how wrong the model
 *   still is on the training examples; it should fall and then flatten.
 * Used by: TrainingJobCard.
 *
 * Example input: [{ step: 10, loss: 2.1 }, { step: 20, loss: 1.7 }, …]
 */
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import type { Job } from '../training.types';

const lossChart = {
  loss: { label: 'Training loss', color: 'var(--chart-1)' },
} satisfies ChartConfig;

export function LossChart({ points }: { points: Job['lossHistory'] }) {
  return (
    <ChartContainer config={lossChart} className="h-56 w-full">
      <LineChart data={points}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="step" tickLine={false} axisLine={false} />
        <YAxis tickLine={false} axisLine={false} width={40} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Line
          dataKey="loss"
          stroke="var(--color-loss)"
          dot={false}
          strokeWidth={2}
        />
      </LineChart>
    </ChartContainer>
  );
}
