/**
 * What: the calls the Admin pages make to the API.
 * Used by: features/admin/hooks/*.
 * Calls: lib/api.ts.
 *
 * Examples (real):
 *   fetchOverview()       -> { days: 14, totalQuestions: 18, … }
 *   fetchActivity()       -> { rows: [newest 50], next: <id> }
 *   fetchActivity(209)    -> the 50 entries before id 209
 */
import { api } from '@/lib/api';
import type { ActivityPage, Overview } from './admin.types';

export const fetchOverview = () => api<Overview>('/api/admin/overview');

export const fetchActivity = (before?: number) =>
  api<ActivityPage>(`/api/admin/activity${before ? `?before=${before}` : ''}`);
