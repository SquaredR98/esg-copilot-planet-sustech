/**
 * What: the shared ESG library (read only): file, pages, passages.
 * Used by: DataPage.
 * Uses: hooks/use-library.
 *
 * Example row (real): GRI_BRSR_Linkage.pdf | pages | 138 passages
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
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useLibrary } from '../hooks/use-library';

export function LibraryCard() {
  const library = useLibrary();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Shared ESG library</CardTitle>
        <CardDescription>
          Public BRSR and GRI documents every organisation can ask about.
          Managed by the platform, read only.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>File</TableHead>
              <TableHead className="text-right">Pages</TableHead>
              <TableHead className="text-right">Passages</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {library.data?.map((f) => (
              <TableRow key={f.id}>
                <TableCell className="font-medium">{f.fileName}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {f.pageCount}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {f.passages}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
