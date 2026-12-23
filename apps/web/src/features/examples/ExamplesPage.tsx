/**
 * What: the Examples page (Training Studio > Examples), layout only.
 * Used by: App.tsx at /studio/examples (admins only).
 * Uses: useDataset (data feature: the current version), hooks/use-examples
 *   (list + filter + polling), the components in components/.
 *
 * Top to bottom: generate card -> upload pairs card -> 5 number cards
 * -> filters -> example cards -> pager. Stats and list appear once a
 * version has examples.
 * Where things happen: every API call in examples.api.ts; buttons in
 * components/ExampleActions.tsx; counting in example-counts.ts.
 */
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { useDataset } from '@/features/data';
import { ExampleListCard } from './components/ExampleListCard';
import { ExampleStats } from './components/ExampleStats';
import { GenerateCard } from './components/GenerateCard';
import { UploadPairsCard } from './components/UploadPairsCard';
import { useExamples } from './hooks/use-examples';

export default function ExamplesPage() {
  const { detail, hasNoDataset } = useDataset();
  const version = detail?.current ?? null;
  const ex = useExamples(version?.id);
  const d = ex.data;
  const isFiltered = ex.filter.tab !== 'all' || ex.filter.kind !== '';
  const hasExamples = !!d && (d.groups.length > 0 || isFiltered);
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader
        title="Examples"
        description={
          'Questions and answers generated from your documents (or ' +
          'uploaded by you), each with ' +
          'its source and exact quote. Review them before training: the ' +
          'model learns from every example that is not removed.'
        }
      />
      {(hasNoDataset || (detail && !version)) && (
        <Card>
          <CardContent className="py-10 text-center text-sm">
            Upload documents on the Data page first.
          </CardContent>
        </Card>
      )}
      {version && (
        <GenerateCard
          versionId={version.id}
          versionNo={version.version}
          isReady={version.status === 'ready'}
          generation={d?.generation ?? null}
        />
      )}
      {version && (
        <UploadPairsCard
          versionId={version.id}
          isReady={version.status === 'ready'}
        />
      )}
      {hasExamples && version && (
        <>
          <ExampleStats groups={d.groups} />
          <ExampleListCard data={d} list={ex} versionId={version.id} />
        </>
      )}
    </div>
  );
}
