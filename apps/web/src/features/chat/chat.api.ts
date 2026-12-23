/**
 * What: every call the chat page makes to the API.
 * Used by: hooks/use-chat, SourceList.
 * Calls: lib/api.ts, lib/sse.ts.
 *
 * Examples (real, org01 analyst):
 *   startConversation() -> 'c_d7390f37ba74'
 *   askQuestionStream('c_d739…', 'How much diesel was used in backup
 *     generators?', onSentence) -> { status: 'answered', answer: '41,500
 *     litres [4]', sources: [{ id: 4, file: 'org01-energy-note.md', … }] }
 *     (onSentence gets each checked sentence before that, as it arrives)
 *   openSourceFile('/api/files/f_908e9356ce0d/view?page=1') -> opens the
 *     file in a new tab at page 1
 */
import { api } from '@/lib/api';
import { postEvents } from '@/lib/sse';
import type { ChatAnswer, ChatModel } from './chat.types';

/** modelVersion: the version picked in chat; none = the server's default. */
export async function startConversation(modelVersion?: string) {
  const r = await api<{ conversationId: string }>('/api/conversations', {
    method: 'POST',
    json: modelVersion ? { modelVersion } : {},
  });
  return r.conversationId;
}

/** Versions a user may chat with: published, own or shared. */
export async function fetchChatModels() {
  const all = await api<ChatModel[]>('/api/models');
  return all.filter((m) => m.status === 'published');
}

/**
 * Ask, streamed: onSentence gets each checked sentence as it arrives; the
 * promise resolves with the whole answer (the 'done' event), the same
 * reply POST …/messages gives.
 */
export async function askQuestionStream(
  conversationId: string,
  question: string,
  onSentence: (text: string) => void,
): Promise<ChatAnswer> {
  const url = `/api/conversations/${conversationId}/messages/stream`;
  for await (const e of postEvents(url, { question })) {
    if (e.event === 'sentence') onSentence((e.data as { text: string }).text);
    if (e.event === 'done') return (e.data as { answer: ChatAnswer }).answer;
    if (e.event === 'error') {
      const { requestId } = e.data as { requestId: string };
      throw new Error(`Internal error (${requestId})`);
    }
  }
  throw new Error('The answer stopped before it finished');
}

/**
 * Opening a file: fetch it (the session cookie goes along), then open the
 * downloaded copy at the cited PDF page (a blob URL can carry #page=).
 * Returns false if the file can't be opened.
 */
/** 👍 = 1, 👎 = -1 (+ optional reason) on one saved answer. */
export const sendFeedback = (v: {
  messageId: string;
  rating: 1 | -1;
  reason?: string;
}) =>
  api<{ ok: true }>(`/api/messages/${v.messageId}/feedback`, {
    method: 'POST',
    json: { rating: v.rating, reason: v.reason },
  });

export async function openSourceFile(url: string): Promise<boolean> {
  const res = await fetch(url);
  if (!res.ok) return false;
  const page = new URL(url, location.origin).searchParams.get('page');
  const blobUrl = URL.createObjectURL(await res.blob());
  window.open(blobUrl + (page ? `#page=${page}` : ''), '_blank');
  return true;
}
