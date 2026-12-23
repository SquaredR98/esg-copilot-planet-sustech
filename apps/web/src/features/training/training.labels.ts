/**
 * What: words the Training page shows for presets and job statuses, and
 *   small formatters.
 * Used by: components/*.
 *
 * Examples: formatHours(0.02) -> 'about 2 min'; formatHours(1.5) ->
 *   'about 1.5 h'; isActive('running') -> true; isActive('failed') -> false
 */
import type { JobStatus, Preset } from './training.types';

export const PRESETS: { id: Preset; title: string; hint: string }[] = [
  {
    id: 'quick',
    title: 'Quick',
    hint: 'One pass over the examples. A fast first check.',
  },
  {
    id: 'standard',
    title: 'Standard',
    hint: 'Two passes with a larger add-on. Use this for the real model.',
  },
];

export const STATUS_LABEL: Record<JobStatus, string> = {
  queued: 'Waiting for the GPU',
  running: 'Training',
  succeeded: 'Finished',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

export const STATUS_VARIANT: Record<
  JobStatus,
  'default' | 'secondary' | 'destructive' | 'outline'
> = {
  queued: 'outline',
  running: 'default',
  succeeded: 'secondary',
  failed: 'destructive',
  cancelled: 'outline',
};

export const isActive = (status = '') =>
  status === 'queued' || status === 'running';

export function formatHours(hours: number) {
  if (hours < 1) return `about ${Math.max(1, Math.ceil(hours * 60))} min`;
  return `about ${Math.round(hours * 10) / 10} h`;
}

/** '12:05' for today; the date too for an older run. */
export function formatWhen(iso: string | null) {
  if (!iso) return '—';
  const d = new Date(iso);
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay
    ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}

/**
 * Run time: '4 min 10 s' once finished; 'since 12:50 PM' while it runs
 * (the page only redraws when the job changes, so a live count would
 * freeze); '—' if it never started.
 */
export function formatDuration(start: string | null, end: string | null) {
  if (!start) return '—';
  if (!end) return `since ${formatWhen(start)}`;
  const s = Math.round(
    (new Date(end).getTime() - new Date(start).getTime()) / 1000,
  );
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
}
