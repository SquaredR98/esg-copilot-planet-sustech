/**
 * What: the Answers page's list: newest chat answers first, 20 a page,
 *   "Load older" asks for the page before the last answer seen.
 * Used by: AnswersPage. Calls: admin.api.ts (fetchAnswers).
 *
 * Example: first page -> 20 answers + next '2026-12-23T09:23:32.784Z';
 *   loadOlder() -> GET /api/admin/answers?before=2026-12-23T09:23:32.784Z
 */
import { useInfiniteQuery } from '@tanstack/react-query';
import { fetchAnswers } from '../admin.api';

export function useAnswers() {
  const q = useInfiniteQuery({
    queryKey: ['admin-answers'],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => fetchAnswers(pageParam),
    getNextPageParam: (last) => last.next ?? undefined,
  });
  return {
    answers: q.data?.pages.flatMap((p) => p.rows) ?? [],
    isLoading: q.isPending,
    error: q.isError ? q.error.message : null,
    isEmpty: q.isSuccess && q.data.pages[0]?.rows.length === 0,
    hasOlder: q.hasNextPage,
    isLoadingOlder: q.isFetchingNextPage,
    loadOlder: () => void q.fetchNextPage(),
  };
}
