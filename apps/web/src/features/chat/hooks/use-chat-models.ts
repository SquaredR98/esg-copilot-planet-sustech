/**
 * What: the versions the user may chat with, and which one is the default:
 *   the organisation's own published version, else the shared base model
 *   (the same rule the API uses when none is picked, pick-model.service).
 * Used by: ChatPage. Calls: chat.api.ts (fetchChatModels).
 *
 * Example (org01, 23 Dec 2026): models = [org01-esg-v3 (90%), base (82%)],
 *   defaultId = 'org01-esg-v3'. org02: [base], defaultId = 'base'.
 */
import { useQuery } from '@tanstack/react-query';
import { fetchChatModels } from '../chat.api';
import type { ChatModel } from '../chat.types';

export function useChatModels() {
  const q = useQuery({ queryKey: ['chat-models'], queryFn: fetchChatModels });
  const models = q.data ?? [];
  return { models, defaultId: defaultModelId(models) };
}

/** Own published version first, else the first (shared base). */
export function defaultModelId(models: ChatModel[]) {
  return (models.find((m) => !m.shared) ?? models[0])?.id;
}
