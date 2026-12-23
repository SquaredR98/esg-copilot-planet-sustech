import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { api, ApiError } from '@/lib/api';

export default function ModelsPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader
        title="Models"
        description={
          'Every trained version with its test scores. Publish the ' +
          'one your users should chat with, or roll back.'
        }
      />
      <ModelsCard />
    </div>
  );
}

interface ModelRow {
  id: string;
  baseModel: string;
  status: string;
  scores: Record<string, number>;
  shared: boolean;
}

function ModelsCard() {
  const qc = useQueryClient();
  const models = useQuery({
    queryKey: ['models'],
    queryFn: () => api<ModelRow[]>('/api/models'),
  });
  const publish = useMutation({
    mutationFn: (id: string) =>
      api(`/api/models/${id}/publish`, { method: 'POST', json: {} }),
    onSuccess: () => {
      toast.success('Published');
      qc.invalidateQueries({ queryKey: ['models'] });
    },
    onError: (e) =>
      toast.error(
        e instanceof ApiError && e.status === 409
          ? // TODO: override-with-reason dialog
            'Blocked by the quality gate: this version scores worse ' +
              'than the current one.'
          : (e as Error).message,
      ),
  });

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
              <TableRow key={m.id}>
                <TableCell className="font-medium">
                  {m.id}
                  {m.shared && (
                    <Badge variant="outline" className="ml-2">
                      shared
                    </Badge>
                  )}
                </TableCell>
                <TableCell>{m.baseModel}</TableCell>
                <TableCell>
                  {m.scores.overall != null
                    ? `${Math.round(m.scores.overall * 100)}%`
                    : '—'}
                </TableCell>
                <TableCell>
                  <Badge
                    variant={m.status === 'published' ? 'default' : 'secondary'}
                  >
                    {m.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  {!m.shared && m.status !== 'published' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => publish.mutate(m.id)}
                      disabled={publish.isPending}
                    >
                      Publish
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
