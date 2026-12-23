/**
 * Example generation: turns a dataset version's passages into training
 *   examples. Each example is exactly what the model will see in chat
 *   (rules + up to 6 retrieved sources + a question) and the exact JSON
 *   reply it should give.
 *
 *   Generate (Examples page) -> queue 'generate-examples' ->
 *   generateExamples(job):
 *   1. save-examples  clearOldGenerated: drop unapproved generated ones
 *   2. passage-pool   trainable passages, own files first
 *   3. make-qa        ~70%: teacher writes Q + A + quote from a passage;
 *                     qa-checks drop bad replies (reason counted)
 *   4. make-not-found ~20%: a qa question with its answering file removed
 *   5. make-refuse    ~10%: off-topic questions -> polite refusal
 *   6. save-examples  insert, recount; progress.ts saves after every try
 *
 * Real run (org01 v3, 40 asked, 23 Dec): 41 tried, 39 kept
 *   (28 qa, 7 not_found, 4 refuse) + 1 approved from an earlier run = 40.
 * Admins then review them on the Examples page before training.
 */
export { generateExamples, type GenerateJob } from './generate-examples.js';
