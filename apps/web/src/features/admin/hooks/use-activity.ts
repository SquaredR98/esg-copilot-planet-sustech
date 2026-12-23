/**
 * What: the activity log, page by page ("Load older" asks for the next).
 * Used by: ActivityPage.
 * Calls: admin.api.ts (fetchActivity).
 *
 * Example: first page = newest 50; loadOlder() appends the 50 before the
 *   last one shown; hasOlder false once the API says next: null.
 */
import { useInfiniteQuery } from '@tanstack/react-query';
import { fetchActivity } from '../admin.api';

export function useActivity() {
  const q = useInfiniteQuery({
    queryKey: ['admin-activity'],
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam }) => fetchActivity(pageParam),
    getNextPageParam: (last) => last.next ?? undefined,
  });
  return {
    entries: q.data?.pages.flatMap((p) => p.rows) ?? [],
    isLoading: q.isPending,
    error: q.isError ? q.error.message : null,
    isEmpty: q.isSuccess && q.data.pages[0]?.rows.length === 0,
    hasOlder: q.hasNextPage,
    isLoadingOlder: q.isFetchingNextPage,
    loadOlder: () => void q.fetchNextPage(),
  };
}
