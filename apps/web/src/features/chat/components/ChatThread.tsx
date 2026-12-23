/**
 * What: the scrolling list of questions (right, green bubbles) and answers
 *   (cards), plus "Searching sources…" while waiting.
 * Used by: ChatPage.
 * Uses: AnswerCard, hooks/use-scroll-to-end.
 */
import { cn } from '@/lib/utils';
import type { Turn } from '../chat.types';
import { useScrollToEnd } from '../hooks/use-scroll-to-end';
import { AnswerCard } from './AnswerCard';

export function ChatThread(props: { turns: Turn[]; isAsking: boolean }) {
  const end = useScrollToEnd(props.turns);
  return (
    <div className="flex-1 space-y-4 overflow-y-auto pb-4">
      {props.turns.map((t, i) =>
        t.role === 'user' ? (
          <div
            key={i}
            className={cn(
              'ml-auto w-fit max-w-[80%] rounded-lg px-4 py-2',
              'bg-primary text-primary-foreground',
            )}
          >
            {t.text}
          </div>
        ) : (
          <AnswerCard key={i} a={t.answer} />
        ),
      )}
      {props.isAsking && (
        <p className="text-sm text-muted-foreground">
          Searching sources and writing an answer…
        </p>
      )}
      <div ref={end} />
    </div>
  );
}
