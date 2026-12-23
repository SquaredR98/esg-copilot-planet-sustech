/**
 * What: card "4. Compare & publish": every model version in a table.
 * Used by: ModelsPage.
 * Data: hooks/use-models (list), hooks/use-publish-model (button).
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
import { ModelTableRow } from './ModelTableRow';

export function ModelsCard() {
  const models = useModels();
  const publish = usePublishModel();
  return (
    <Card>
      <CardHeader>
        <CardTitle>4. Compare & publish</CardTitle>
        <CardDescription>
          A version that scores worse than the current one can't be published
          without an admin reason.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Version</TableHead>
              <TableHead>Base</TableHead>
              <TableHead>Overall</TableHead>
              <TableHead>Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {models.data?.map((m) => (
              <ModelTableRow
                key={m.id}
                m={m}
                onPublish={publish.mutate}
                busy={publish.isPending}
              />
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
