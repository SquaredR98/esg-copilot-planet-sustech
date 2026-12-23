/**
 * What: the bar above the list: status tabs, kind dropdown, approve all.
 * Used by: ExamplesPage.
 * Uses: ApproveAllButton.
 *
 * Example: click "To review" -> onTab('kept') (the list shows the 39
 *   waiting ones); choose "Off topic" -> onKind('refuse').
 */
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { KIND_LABEL, STATUS_TABS } from '../examples.labels';
import type { ExampleFilter, Kind } from '../examples.types';
import { ApproveAllButton } from './ApproveAllButton';

export function ExampleFilters(props: {
  filter: ExampleFilter;
  onTab: (tab: ExampleFilter['tab']) => void;
  onKind: (kind: ExampleFilter['kind']) => void;
  versionId: string;
  toReview: number;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Tabs
        value={props.filter.tab}
        onValueChange={(v) => props.onTab(v as ExampleFilter['tab'])}
      >
        <TabsList>
          {STATUS_TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <select
        aria-label="Kind"
        className="h-8 rounded-md border bg-background px-2 text-sm"
        value={props.filter.kind}
        onChange={(e) => props.onKind(e.target.value as Kind | '')}
      >
        <option value="">All kinds</option>
        {(Object.keys(KIND_LABEL) as Kind[]).map((k) => (
          <option key={k} value={k}>
            {KIND_LABEL[k]}
          </option>
        ))}
      </select>
      <ApproveAllButton versionId={props.versionId} count={props.toReview} />
    </div>
  );
}
