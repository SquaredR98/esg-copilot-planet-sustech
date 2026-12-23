/**
 * Chat feature: ask questions, see answers with checked sources.
 *
 *   ChatPage.tsx           the page (layout only)
 *   hooks/use-chat.ts      the turns, asking, starting over
 *   hooks/use-chat-models.ts  versions to chat with + the default
 *   hooks/use-send-feedback.ts  saves 👍 / 👎
 *   components/            thread, answer card, sources, removed
 *                          statements, feedback, model picker, question box
 *   chat.api.ts            every API call (+ opening a source file)
 *   chat.labels.ts         words for statuses and locations
 *   chat.types.ts          a turn; the answer shape is shared with the API
 */
export { default as ChatPage } from './ChatPage';
