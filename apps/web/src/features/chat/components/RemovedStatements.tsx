/**
 * What: the folded "N statement(s) removed" list under an answer: what
 *   the model said that no source backed (struck through).
 * Used by: AnswerCard.
 *
 * Example (real): asked about water at the Pune plant, the model wrote
 *   "The water consumption at the Pune plant in 2019 was 10,000
 *   kilolitres." -> removed (no source has that number); the reply is
 *   "not found" with this list underneath.
 * Why removed sentences are checked: modules/chat/answer/check-sentences.ts
 * in the API.
 */
export function RemovedStatements({ items }: { items?: string[] }) {
  if (!items?.length) return null;
  return (
    <details className="text-xs text-muted-foreground">
      <summary className="cursor-pointer">
        {items.length} statement(s) removed: the sources did not back them
      </summary>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        {items.map((s, i) => (
          <li key={i} className="line-through">
            {s}
          </li>
        ))}
      </ul>
    </details>
  );
}
