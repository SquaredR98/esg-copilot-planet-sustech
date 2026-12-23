/**
 * What: loads the Admin overview numbers.
 * Used by: OverviewPage.
 * Calls: admin.api.ts (fetchOverview).
 */
import { useQuery } from '@tanstack/react-query';
import { fetchOverview } from '../admin.api';

export const useOverview = () =>
  useQuery({ queryKey: ['admin-overview'], queryFn: fetchOverview });
