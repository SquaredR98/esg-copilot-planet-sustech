/**
 * What: the words the Data page shows for codes from the API.
 * Used by: UploadCard, FilesCard, DataStats.
 *
 * Examples:
 *   ACCESS_GROUP_LABEL.finance               -> 'Finance only'
 *   describeMasked({ EMAIL: 1, PHONE: 1 })   -> '1 email, 1 phone'
 *   describeMasked({})                       -> 'none'
 */

export const ACCESS_GROUP_LABEL: Record<string, string> = {
  all_staff: 'All staff',
  finance: 'Finance only',
};

/** Same list the API accepts (apps/api/src/modules/data/file-type.ts). */
export const ACCEPTED_FILE_TYPES = '.pdf,.docx,.xlsx,.csv,.md,.txt,.jsonl';

export function describeMasked(masked: Record<string, number> | undefined) {
  const entries = Object.entries(masked ?? {});
  if (entries.length === 0) return 'none';
  return entries.map(([kind, n]) => `${n} ${kind.toLowerCase()}`).join(', ');
}
