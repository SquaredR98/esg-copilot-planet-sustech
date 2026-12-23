/**
 * What: every call the chat page makes to the API.
 * Used by: hooks/use-chat, SourceList.
 * Calls: lib/api.ts.
 *
 * Examples (real, org01 analyst):
 *   startConversation() -> 'c_d7390f37ba74'
 *   askQuestion('c_d739…', 'How much diesel was used in backup
 *     generators?') -> { status: 'answered', answer: '41,500 litres [4]',
 *     sources: [{ id: 4, file: 'org01-energy-note.md', page: 1, … }] }
 *   openSourceFile('/api/files/f_908e9356ce0d/view?page=1') -> opens the
 *     file in a new tab at page 1
 */
import { api, getToken } from '@/lib/api';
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

export const askQuestion = (conversationId: string, question: string) =>
  api<ChatAnswer>(`/api/conversations/${conversationId}/messages`, {
    method: 'POST',
    json: { question },
  });

/**
 * Opening a file needs the login token, which a plain link can't send: so
 * fetch it, then open the downloaded copy (at the cited PDF page).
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
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) return false;
  const page = new URL(url, location.origin).searchParams.get('page');
  const blobUrl = URL.createObjectURL(await res.blob());
  window.open(blobUrl + (page ? `#page=${page}` : ''), '_blank');
  return true;
}
