/**
 * What: the Chat page, layout only: header line, the thread, the box.
 * Used by: App.tsx at /chat (every signed-in user).
 * Uses: hooks/use-chat (turns, ask, start over), ChatThread, QuestionBox.
 *
 * How an answer is made (search, relevance gate, model, sentence checks,
 * quotes) is in the API: apps/api/src/modules/chat/answer/answer-question.ts.
 */
import { Button } from '@/components/ui/button';
import { ChatThread } from './components/ChatThread';
import { QuestionBox } from './components/QuestionBox';
import { useChat } from './hooks/use-chat';

export default function ChatPage() {
  const chat = useChat();
  return (
    <div className="mx-auto flex h-[calc(100svh-57px)] max-w-3xl flex-col px-4">
      <div className="flex items-center justify-between py-3">
        <p className="text-sm text-muted-foreground">
          Answers come only from your documents and the shared ESG library, with
          sources.
        </p>
        <Button variant="outline" size="sm" onClick={chat.newConversation}>
          New conversation
        </Button>
      </div>
      <ChatThread turns={chat.turns} isAsking={chat.isAsking} />
      <QuestionBox isAsking={chat.isAsking} onAsk={chat.ask} />
    </div>
  );
}
