/**
 * Chat module: conversations, answers with checked sources, feedback.
 * Other code uses ONLY these exports.
 *
 * START HERE to understand chat: answer/answer-question.ts lists every
 * step, with real examples; each step is its own file in answer/.
 *
 * Where to look:
 *   chat.routes.ts          the URLs and the middleware on each
 *   chat.controller.ts      HTTP in/out
 *   ask.service.ts          start a conversation; ask -> answer -> save
 *   pick-model.service.ts   which model answers
 *   feedback.service.ts     thumbs up / down
 *   chat.repository.ts      the SQL
 *   answer/                 how an answer is made and checked
 *     answer-question.ts      the steps, in order
 *     relevance-gate.ts       step 2: anything relevant found?
 *     ask-model.ts            step 3: the model's JSON reply
 *     check-sentences.ts      step 4: keep only backed sentences
 *     pick-quotes.ts          step 5: a real quote per source
 *     to-source.ts            step 6: source cards with open links
 * Search itself (who may see which passage, meaning + keywords) lives in
 * packages/shared/src/db/search.ts: the trainer's examples use it too.
 */
export { chatRouter } from './chat.routes.js';
// The test runner (evaluation module) asks questions the same way chat does.
export { answerQuestion } from './answer/answer-question.js';
