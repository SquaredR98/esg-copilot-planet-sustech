/**
 * What: a source number like [1], in the citation colour.
 * Used by: ExampleBody, EditExampleDialog.
 */
export function SourceNo({ n }: { n: number | null }) {
  return <span className="font-medium text-citation">[{n}]</span>;
}
