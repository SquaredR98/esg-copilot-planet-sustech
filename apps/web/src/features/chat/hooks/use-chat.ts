/**
 * What: the conversation on screen: its turns, asking, starting over.
 * Used by: ChatPage.
 * Calls: chat.api.ts (startConversation, askQuestion).
 *
 * Example: ask('How much diesel …?') -> turns gets the question at once,
 *   then the answer when it arrives (isAsking true in between).
 * The conversation is created on the server at the FIRST question, not on
 * "New conversation" (which only clears the screen): so the first question
 * is never lost.
 */
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { askQuestion, startConversation } from '../chat.api';
import type { Turn } from '../chat.types';

/** modelVersion: the version picked above the chat (none = default). */
export function useChat(modelVersion?: string) {
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const mutation = useMutation({
    mutationFn: async (question: string) => {
      let id = conversationId;
      if (!id) {
        id = await startConversation(modelVersion);
        setConversationId(id);
      }
      return askQuestion(id, question);
    },
    onMutate: (q) => setTurns((t) => [...t, { role: 'user', text: q }]),
    onSuccess: (answer) =>
      setTurns((t) => [...t, { role: 'assistant', answer }]),
    onError: (e) => toast.error((e as Error).message),
  });
  return {
    turns,
    isAsking: mutation.isPending,
    ask: (question: string) => mutation.mutate(question),
    newConversation: () => {
      setConversationId(null);
      setTurns([]);
    },
  };
}
