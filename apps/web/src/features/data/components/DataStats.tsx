/**
 * What: the five number cards at the top of the Data page.
 * Used by: DataPage.
 * Uses: StatCard (skeleton while loading), VersionBadge.
 *
 * Example (org01, real): Current version v3 (current · ready) | Files 1 |
 *   Pages read 1 | Passages 1 | Personal data masked "1 email, 1 phone"
 */
import { StatCard } from '@/components/layout/StatCard';
import { describeMasked } from '../data.labels';
import type { DatasetDetail } from '../data.types';
import { VersionBadge } from './VersionBadge';

/** detail undefined = still loading: every card shows a skeleton. */
export function DataStats({ detail }: { detail: DatasetDetail | undefined }) {
  const current = detail?.current;
  const s = current?.summary;
  const show = <T,>(value: T) => (detail ? value : undefined);
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <StatCard
        label="Current version"
        value={show(current ? `v${current.version}` : '–')}
        hint={current && <VersionBadge version={current} isCurrent />}
      />
      <StatCard label="Files" value={show(s?.files ?? 0)} />
      <StatCard label="Pages read" value={show(s?.pages ?? 0)} />
      <StatCard
        label="Passages"
        value={show(s?.passages ?? 0)}
        hint="Searchable pieces of text"
      />
      <StatCard
        label="Personal data masked"
        value={show(describeMasked(s?.masked))}
        hint="Replaced before storing"
      />
    </div>
  );
}
