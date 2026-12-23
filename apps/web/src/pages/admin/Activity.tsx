import { useInfiniteQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { api } from '@/lib/api';

type Row = {
  id: number;
  userEmail: string | null;
  action: string;
  target: string | null;
  detail: Record<string, unknown>;
  createdAt: string;
};
type Page = { rows: Row[]; next: number | null };

// Failed sign-ins and deletions stand out in red.
const WARN = new Set(['login_failed', 'delete', 'publish_override']);

export default function ActivityPage() {
  const q = useInfiniteQuery({
    queryKey: ['admin-activity'],
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam }) =>
      api<Page>(
        `/api/admin/activity${pageParam ? `?before=${pageParam}` : ''}`,
      ),
    getNextPageParam: (last) => last.next ?? undefined,
  });
  const rows = q.data?.pages.flatMap((p) => p.rows) ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader
        title="Activity log"
        description={
          'Who did what and when. Entries ' +
          'are only ever added, never edited.'
        }
      />
      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Target</TableHead>
                <TableHead>Detail</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="whitespace-nowrap tabular-nums">
                    {new Date(r.createdAt).toLocaleString()}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={WARN.has(r.action) ? 'destructive' : 'secondary'}
                    >
                      {r.action}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs">
                    {r.userEmail ?? '–'}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {r.target ?? '–'}
                  </TableCell>
                  <TableCell className="max-w-xs truncate text-xs">
                    {Object.keys(r.detail).length
                      ? JSON.stringify(r.detail)
                      : '–'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {q.isPending && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Loading…
            </p>
          )}
          {q.isError && (
            <p className="py-6 text-sm text-destructive">{q.error.message}</p>
          )}
          {q.isSuccess && rows.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No activity yet.
            </p>
          )}
          {q.hasNextPage && (
            <div className="flex justify-center pt-4">
              <Button
                variant="outline"
                onClick={() => q.fetchNextPage()}
                disabled={q.isFetchingNextPage}
              >
                Load older
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
