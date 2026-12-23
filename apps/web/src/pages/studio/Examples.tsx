import { ListChecks } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export default function ExamplesPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader
        title="Examples"
        description={
          'Question and answer pairs generated from your documents, each ' +
          'with its source page and exact quote. Review, edit or delete ' +
          'them before training.'
        }
      />
      <Card>
        <CardContent
          className={cn(
            'flex flex-col items-center',
            'gap-3 py-16 text-center',
          )}
        >
          <ListChecks className="size-10 text-muted-foreground" />
          <p className="font-medium">No examples yet</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Upload documents on the Data page, then generate examples. They will
            appear here for review.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
