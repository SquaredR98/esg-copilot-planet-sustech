/**
 * What: a grey centred line for an empty chart or list.
 * Used by: QuestionsPerDayChart, OutcomeBars.
 */
export function EmptyNote({ text }: { text: string }) {
  return (
    <p className="py-12 text-center text-sm text-muted-foreground">{text}</p>
  );
}
