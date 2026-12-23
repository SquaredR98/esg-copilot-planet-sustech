/**
 * What: card "4. Compare & publish": every model version in a table, with
 *   the override dialog for when the quality gate blocks a publish.
 * Used by: ModelsPage (which shows the chosen row's results below).
 * Data: hooks/use-models (list), use-publish-model, use-start-test-run.
 */
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useModels } from '../hooks/use-models';
import { usePublishModel } from '../hooks/use-publish-model';
import { useStartTestRun } from '../hooks/use-start-test-run';
import { ModelTableRow } from './ModelTableRow';
import { OverrideDialog } from './OverrideDialog';

export function ModelsCard(props: {
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const models = useModels();
  const publish = usePublishModel();
  const test = useStartTestRun();
  return (
    <Card>
      <CardHeader>
        <CardTitle>4. Compare & publish</CardTitle>
        <CardDescription>
          New versions are tested on the 61-question test set by themselves. A
          version that scores worse than the live one, or leaks anything, can
          only be published with an admin's written reason.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Version</TableHead>
              <TableHead>Base</TableHead>
              <TableHead>Correct</TableHead>
              <TableHead>Leaks</TableHead>
              <TableHead>Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {models.data?.map((m) => (
              <ModelTableRow
                key={m.id}
                m={m}
                selected={props.selected === m.id}
                busy={publish.isPending || test.isPending}
                onSelect={() => props.onSelect(m.id)}
                onTest={() => {
                  test.mutate(m.id);
                  props.onSelect(m.id);
                }}
                onPublish={() => publish.mutate({ id: m.id })}
              />
            ))}
          </TableBody>
        </Table>
      </CardContent>
      <OverrideDialog
        modelId={publish.blocked}
        busy={publish.isPending}
        onClose={publish.closeBlocked}
        onPublish={(overrideReason) =>
          publish.mutate({ id: publish.blocked!, overrideReason })
        }
      />
    </Card>
  );
}
