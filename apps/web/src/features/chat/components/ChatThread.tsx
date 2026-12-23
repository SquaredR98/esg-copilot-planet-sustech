/**
 * What: the scrolling list of questions (right, green bubbles) and answers
 *   (cards), plus the answer still arriving (DraftAnswer) while asking.
 * Used by: ChatPage.
 * Uses: AnswerCard, DraftAnswer, hooks/use-scroll-to-end.
 */
import { cn } from '@/lib/utils';
import type { Turn } from '../chat.types';
import { useScrollToEnd } from '../hooks/use-scroll-to-end';
import { AnswerCard } from './AnswerCard';
import { DraftAnswer } from './DraftAnswer';

export function ChatThread(props: {
  turns: Turn[];
  isAsking: boolean;
  draft: string[];
}) {
  const end = useScrollToEnd(props.turns.length + props.draft.length);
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
      {props.isAsking && <DraftAnswer sentences={props.draft} />}
      <div ref={end} />
    </div>
  );
}
