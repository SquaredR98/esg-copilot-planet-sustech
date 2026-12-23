/**
 * What: "Upload your own Q&A pairs": pick a .jsonl or .csv file
 *   (assignment Appendix C.2 fields); shows how many were added and why
 *   each other row was not.
 * Used by: ExamplesPage. Uses: hooks/use-upload-pairs.
 * The checks: apps/api/src/modules/examples/check-pair.ts.
 *
 * Example (real, org01 v11, 4 rows): "Added 2 pairs (waiting for review).
 *   Not added: row 3: quote not found on that page; row 4: number not in
 *   the passage".
 */
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useUploadPairs } from '../hooks/use-upload-pairs';

const pairs = (n: number) => `${n} ${n === 1 ? 'pair' : 'pairs'}`;
const FIELDS = 'question, answer, source_file, page, quote, split';

export function UploadPairsCard(p: { versionId: string; isReady: boolean }) {
  const upload = useUploadPairs(p.versionId);
  const input = useRef<HTMLInputElement>(null);
  const r = upload.data;
  const pick = (input: HTMLInputElement) => {
    const file = input.files?.[0];
    if (file) upload.mutate(file);
    input.value = ''; // the same file can be picked again
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle>Upload your own Q&amp;A pairs</CardTitle>
        <CardDescription>
          A .jsonl file (one pair per line) or a .csv with a header row:{' '}
          <code>{FIELDS}</code> (page and split optional). Each pair gets the
          same checks as generated ones: the quote must be found word for word
          in that file (on that page), the numbers must match, no personal data,
          no duplicates.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <input
          ref={input}
          type="file"
          accept=".jsonl,.csv"
          aria-label="Q&A pairs file"
          className="sr-only"
          onChange={(e) => pick(e.currentTarget)}
        />
        <Button
          variant="outline"
          disabled={!p.isReady || upload.isPending}
          onClick={() => input.current?.click()}
        >
          {upload.isPending ? 'Checking pairs…' : 'Choose file'}
        </Button>
        {r && (
          <div className="space-y-1 text-sm">
            <p>Added {pairs(r.added)} (waiting for review).</p>
            {r.rejected.length > 0 && (
              <ul className="list-disc pl-5 text-muted-foreground">
                {r.rejected.map((x) => (
                  <li key={x.row}>
                    Row {x.row}: {x.reason}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
