/**
 * What: loads the organisation's dataset and its detail; asks again every
 *   2 s while any file is still being read, so statuses update by themselves.
 * Used by: DataPage.
 * Calls: data.api.ts (fetchDatasets, fetchDatasetDetail).
 *
 * Example (org01): { datasetId: 'ds_61d74b93d4af', detail: <DatasetDetail>,
 *   hasNoDataset: false }
 * A new organisation: { datasetId: null, detail: undefined,
 *   hasNoDataset: true } (the first upload creates the dataset).
 */
import { useQuery } from '@tanstack/react-query';
import { fetchDatasetDetail, fetchDatasets } from '../data.api';

const POLL_MS = 2000;

export function useDataset() {
  // One dataset per organisation for now.
  const datasets = useQuery({ queryKey: ['datasets'], queryFn: fetchDatasets });
  const datasetId = datasets.data?.[0]?.id ?? null;
  const detail = useQuery({
    queryKey: ['dataset', datasetId],
    enabled: !!datasetId,
    queryFn: () => fetchDatasetDetail(datasetId!),
    refetchInterval: (q) =>
      q.state.data?.files.some((f) => f.status === 'processing')
        ? POLL_MS
        : false,
  });
  return {
    datasetId,
    detail: detail.data,
    hasNoDataset: datasets.isSuccess && !datasetId,
  };
}
