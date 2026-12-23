/**
 * What: the card with the filter bar, the example cards and the pager.
 * Used by: ExamplesPage.
 * Uses: ExampleFilters, ExampleItem, Pager.
 *
 * Example (org01 v3): tab All, page 1 of 2 -> 20 cards, qa ones first.
 */
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { countWhere } from '../example-counts';
import type { useExamples } from '../hooks/use-examples';
import type { ExamplesResponse } from '../examples.types';
import { ExampleFilters } from './ExampleFilters';
import { ExampleItem } from './ExampleItem';
import { Pager } from './Pager';

export function ExampleListCard(props: {
  data: ExamplesResponse;
  list: ReturnType<typeof useExamples>;
  versionId: string;
}) {
  const { data: d, list } = props;
  return (
    <Card>
      <CardHeader className="gap-3">
        <ExampleFilters
          filter={list.filter}
          onTab={list.setTab}
          onKind={list.setKind}
          versionId={props.versionId}
          toReview={countWhere(d.groups, (g) => g.status === 'kept')}
        />
      </CardHeader>
      <CardContent className="space-y-3">
        {d.rows.length === 0 && (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Nothing here.
          </p>
        )}
        {d.rows.map((e) => (
          <ExampleItem key={e.id} e={e} />
        ))}
        <Pager
          page={list.filter.page}
          pageCount={list.pageCount}
          onPage={list.setPage}
        />
      </CardContent>
    </Card>
  );
}
