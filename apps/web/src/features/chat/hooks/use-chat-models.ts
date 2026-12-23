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

export function useChatModels() {
  const q = useQuery({ queryKey: ['chat-models'], queryFn: fetchChatModels });
  const models = q.data ?? [];
  const own = models.find((m) => !m.shared);
  return { models, defaultId: (own ?? models[0])?.id };
}
