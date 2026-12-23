/**
 * Everything about talking to the model, one file per part (prompts/):
 *   system-prompt.ts   the fixed rules + the fixed not-found / off-topic texts
 *   small-talk.ts      "hi", "thanks" -> a fixed reply, no search
 *   build-messages.ts  rules + <sources> + question -> the messages sent
 *   model-reply.ts     the JSON reply format (forced in Ollama, checked here)
 * The SAME format builds the training examples, so fine-tuning teaches the
 * model exactly this contract: cite [n], copy exact quotes, and use status
 * not_found / clarify / off_topic when it can't answer.
 */
export * from './prompts/build-messages.js';
export * from './prompts/model-reply.js';
export * from './prompts/small-talk.js';
export * from './prompts/system-prompt.js';
