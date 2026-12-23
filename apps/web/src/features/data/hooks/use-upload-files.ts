/**
 * What: uploads the chosen files one by one and reports each outcome.
 * Used by: UploadCard.
 * Calls: data.api.ts (createDataset, uploadFile).
 *
 * Example: upload [org01-energy-note.md, same file again, run.exe]
 *   -> results [{ outcome: 'added', detail: 'Added as version 3, being
 *      read…' }, { outcome: 'duplicate', … }, { outcome: 'error',
 *      detail: 'unsupported type .exe' }]
 * One at a time on purpose: each upload makes the next version. One bad
 * file does not stop the rest.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { createDataset, uploadFile } from '../data.api';
import type { UploadResult } from '../data.types';

async function uploadOne(datasetId: string, file: File, group: string) {
  try {
    const r = await uploadFile(datasetId, file, group);
    return r.duplicate
      ? { outcome: 'duplicate', detail: 'Already uploaded, nothing changed' }
      : {
          outcome: 'added',
          detail: `Added as version ${r.version}, being read…`,
        };
  } catch (e) {
    return { outcome: 'error', detail: (e as Error).message };
  }
}

export function useUploadFiles(datasetId: string | null) {
  const qc = useQueryClient();
  const [results, setResults] = useState<UploadResult[]>([]);
  const mutation = useMutation({
    mutationFn: async (input: { files: File[]; group: string }) => {
      const id = datasetId ?? (await createDataset('Main')).id;
      const out: UploadResult[] = [];
      for (const f of input.files) {
        const r = await uploadOne(id, f, input.group);
        out.push({ name: f.name, ...r } as UploadResult);
      }
      return out;
    },
    onSuccess: (r) => {
      setResults(r);
      const added = r.filter((x) => x.outcome === 'added').length;
      toast.success(`${added} of ${r.length} file(s) added`);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['datasets'] });
      void qc.invalidateQueries({ queryKey: ['dataset'] });
    },
  });
  return { upload: mutation, results };
}
