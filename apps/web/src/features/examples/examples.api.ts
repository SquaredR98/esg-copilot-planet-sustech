/**
 * What: every call the Examples page makes to the API.
 * Used by: features/examples/hooks/*.
 * Calls: lib/api.ts.
 *
 * Examples (real, org01 v3 = dsv_dd2bf7f8d093):
 *   fetchExamples('dsv_dd2b…', { tab: 'all', kind: 'qa', page: 1 })
 *     -> GET …/examples?page=1&kind=qa -> 9 rows (29 qa, 20 a page)
 *   approveAll('dsv_dd2b…') -> { approved: 39 }
 *   uploadPairs('dsv_0f53…', pairs.jsonl) -> { added: 2, rejected:
 *     [{ row: 3, reason: 'quote not found on that page' }] }
 *   updateExample({ id: 'ex_b65cdd60087f', status: 'approved' })
 *     -> { ok: true }
 */
import { api } from '@/lib/api';
import type {
  ExampleChange,
  ExampleFilter,
  ExamplesResponse,
  UploadPairsResult,
} from './examples.types';

export function fetchExamples(versionId: string, f: ExampleFilter) {
  const params = new URLSearchParams({ page: String(f.page) });
  if (f.tab !== 'all') params.set('status', f.tab);
  if (f.kind) params.set('kind', f.kind);
  return api<ExamplesResponse>(`/api/versions/${versionId}/examples?${params}`);
}

export const startGeneration = (
  versionId: string,
  body: { count: number; includeLibrary: boolean },
) =>
  api(`/api/versions/${versionId}/examples/generate`, {
    method: 'POST',
    json: body,
  });

export function updateExample({ id, ...body }: ExampleChange) {
  return api(`/api/examples/${id}`, { method: 'PATCH', json: body });
}

export const approveAll = (versionId: string) =>
  api<{ approved: number }>(`/api/versions/${versionId}/examples/approve-all`, {
    method: 'POST',
  });

export function uploadPairs(versionId: string, file: File) {
  const form = new FormData();
  form.append('file', file);
  return api<UploadPairsResult>(`/api/versions/${versionId}/examples/upload`, {
    method: 'POST',
    body: form,
  });
}
