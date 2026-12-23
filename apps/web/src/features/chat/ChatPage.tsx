/**
 * What: the Chat page, layout only: header line, model picker, the
 *   thread, the box.
 * Used by: App.tsx at /chat (every signed-in user).
 * Uses: hooks/use-chat (turns, ask, start over), hooks/use-chat-models
 *   (versions + default), ModelPicker, ChatThread, QuestionBox.
 *
 * How an answer is made (search, relevance gate, model, sentence checks,
 * quotes) is in the API: apps/api/src/modules/chat/answer/answer-question.ts.
 */
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ChatThread } from './components/ChatThread';
import { ModelPicker } from './components/ModelPicker';
import { QuestionBox } from './components/QuestionBox';
import { useChat } from './hooks/use-chat';
import { useChatModels } from './hooks/use-chat-models';

export default function ChatPage() {
  const { models, defaultId } = useChatModels();
  const [picked, setPicked] = useState<string>();
  const model = picked ?? defaultId;
  const chat = useChat(model);
  return (
    <div className="mx-auto flex h-[calc(100svh-57px)] max-w-3xl flex-col px-4">
      <div className="flex items-center justify-between py-3">
        <p className="text-sm text-muted-foreground">
          Answers come only from your documents and the shared ESG library, with
          sources.
        </p>
        <div className="flex shrink-0 gap-2">
          <ModelPicker
            models={models}
            value={model}
            onChange={(id) => {
              setPicked(id);
              chat.newConversation();
            }}
          />
          <Button variant="outline" size="sm" onClick={chat.newConversation}>
            New conversation
          </Button>
        </div>
      </div>
      <ChatThread
        turns={chat.turns}
        isAsking={chat.isAsking}
        draft={chat.draft}
      />
      <QuestionBox isAsking={chat.isAsking} onAsk={chat.ask} />
    </div>
  );
}
