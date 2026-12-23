/**
 * What: the Data page (Training Studio > Data), layout only.
 * Used by: App.tsx at /studio/data (admins only).
 * Uses: hooks/use-dataset (loads + polls), the cards in components/.
 *
 * Top to bottom: upload card -> 5 number cards -> warnings (if any) ->
 * files in the current version -> version history -> shared library.
 * Where things happen: uploading in hooks/use-upload-files.ts, deleting in
 * hooks/use-delete-file.ts, every API call in data.api.ts.
 */
import { PageHeader } from '@/components/layout/PageHeader';
import { DataStats } from './components/DataStats';
import { FilesCard } from './components/FilesCard';
import { LibraryCard } from './components/LibraryCard';
import { ReadWarnings } from './components/ReadWarnings';
import { UploadCard } from './components/UploadCard';
import { VersionsCard } from './components/VersionsCard';
import { useDataset } from './hooks/use-dataset';

export default function DataPage() {
  const { datasetId, detail, hasNoDataset } = useDataset();
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader
        title="Data"
        description={
          "Upload your organisation's documents. They are read, cleaned " +
          'and masked, and can be asked about right away; training is ' +
          'optional.'
        }
      />
      <UploadCard datasetId={datasetId} />
      {!hasNoDataset && <DataStats detail={detail} />}
      <ReadWarnings warnings={detail?.current?.summary.warnings} />
      {detail && <FilesCard files={detail.files} />}
      {detail && (
        <VersionsCard versions={detail.versions} current={detail.current} />
      )}
      <LibraryCard />
    </div>
  );
}
