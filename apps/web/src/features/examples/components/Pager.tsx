/**
 * What: "Previous | Page 1 of 2 | Next"; nothing when there is one page.
 * Used by: ExamplesPage.
 *
 * Example (org01 v3, 40 examples, 20 a page): "Page 1 of 2".
 */
import { Button } from '@/components/ui/button';

export function Pager(props: {
  page: number; // 0-based
  pageCount: number;
  onPage: (page: number) => void;
}) {
  if (props.pageCount <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-3 pt-2">
      <Button
        variant="outline"
        size="sm"
        disabled={props.page === 0}
        onClick={() => props.onPage(props.page - 1)}
      >
        Previous
      </Button>
      <span className="text-sm text-muted-foreground tabular-nums">
        Page {props.page + 1} of {props.pageCount}
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={props.page + 1 >= props.pageCount}
        onClick={() => props.onPage(props.page + 1)}
      >
        Next
      </Button>
    </div>
  );
}
