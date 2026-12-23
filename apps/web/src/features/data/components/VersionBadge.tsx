/**
 * What: a dataset version's status as a badge.
 * Used by: DataStats (current version), VersionsCard.
 *
 * Examples (org01): v3 current -> "current · ready"; v2 -> "ready";
 *   v1 (its file was deleted) -> red "retired".
 */
import { Badge } from '@/components/ui/badge';
import type { Version } from '../data.types';

export function VersionBadge(props: { version: Version; isCurrent?: boolean }) {
  const { status } = props.version;
  if (status === 'deleted') return <Badge variant="destructive">retired</Badge>;
  if (status === 'processing')
    return <Badge variant="secondary">processing</Badge>;
  return (
    <Badge variant={props.isCurrent ? 'default' : 'outline'}>
      {props.isCurrent ? 'current · ready' : 'ready'}
    </Badge>
  );
}
