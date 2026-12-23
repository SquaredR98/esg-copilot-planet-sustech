/**
 * What: the example list of a version plus the filter (tab, kind, page);
 *   asks again every 2 s while a generation is running.
 * Used by: ExamplesPage.
 * Calls: examples.api.ts (fetchExamples).
 *
 * Example: useExamples('dsv_dd2bf7f8d093') -> { data: { rows: [20],
 *   total: 40, … }, filter: { tab: 'all', kind: '', page: 0 }, pageCount: 2,
 *   setTab, setKind, setPage }
 * Changing the tab or kind goes back to page 0.
 */
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { isGenerating } from '../example-counts';
import { fetchExamples } from '../examples.api';
import type { ExampleFilter } from '../examples.types';

const POLL_MS = 2000;
const FIRST: ExampleFilter = { tab: 'all', kind: '', page: 0 };

export function useExamples(versionId: string | undefined) {
  const [filter, setFilter] = useState<ExampleFilter>(FIRST);
  const query = useQuery({
    queryKey: ['examples', versionId, filter.tab, filter.kind, filter.page],
    enabled: !!versionId,
    queryFn: () => fetchExamples(versionId!, filter),
    refetchInterval: (q) =>
      isGenerating(q.state.data?.generation) ? POLL_MS : false,
  });
  const d = query.data;
  return {
    data: d,
    filter,
    pageCount: d ? Math.max(1, Math.ceil(d.total / d.pageSize)) : 1,
    setTab: (tab: ExampleFilter['tab']) =>
      setFilter({ ...filter, tab, page: 0 }),
    setKind: (kind: ExampleFilter['kind']) =>
      setFilter({ ...filter, kind, page: 0 }),
    setPage: (page: number) => setFilter({ ...filter, page }),
  };
}
