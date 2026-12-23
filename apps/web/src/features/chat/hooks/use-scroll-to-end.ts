/**
 * What: scrolls to an element at the end of the list whenever `trigger`
 *   changes (a new turn).
 * Used by: ChatThread.
 *
 * Example: const end = useScrollToEnd(turns); … <div ref={end} />
 */
import { useEffect, useRef } from 'react';

export function useScrollToEnd(trigger: unknown) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(
    // Braces: return nothing. Newer browsers return a Promise from
    // scrollIntoView, and React would take that for a clean-up function.
    () => {
      end.current?.scrollIntoView({ behavior: 'smooth' });
    },
    // Not read inside: the effect must RUN whenever a new turn arrives.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
    [trigger],
  );
  return end;
}
