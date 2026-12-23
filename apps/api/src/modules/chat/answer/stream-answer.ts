/**
 * What: answerQuestion, streamed. Each answer sentence is checked as soon
 *   as the model finishes it and sent only if a source backs it (the same
 *   checkSentences as always). The last event is the whole checked answer,
 *   the same one answerQuestion gives; that is what gets saved.
 * Called by: ../ask.service.ts (askStream, step 4).
 * Calls: prepareAnswer, finishAnswer (answer-question.ts), streamModel
 *   (ask-model.ts), finishedSentences (answer-so-far.ts), checkSentences.
 *
 * Example (events, in order):
 *   { type: 'sentence', text: 'Pune used 5,670 kL …', sourceNo: 1 }
 *   { type: 'done', answer: { status: 'answered', answer: '… [1]', … } }
 */

import { LLMUnavailable, parseModelReply, type ChatAnswer } from '@esg/shared';
import { checkSentences, type CheckedSentence } from './check-sentences.js';
import {
  finishAnswer,
  prepareAnswer,
  type AnswerInput,
} from './answer-question.js';
import { streamModel } from './ask-model.js';
import { finishedSentences } from './answer-so-far.js';
import type { Hit } from '@esg/shared/db';

export type StreamEvent =
  | ({ type: 'sentence' } & CheckedSentence)
  | { type: 'done'; answer: ChatAnswer };

export async function* streamAnswer(
  a: AnswerInput,
): AsyncGenerator<StreamEvent> {
  const p = await prepareAnswer(a);
  if ('done' in p) {
    yield { type: 'done', answer: p.done }; // no model needed
    return;
  }
  let raw = '';
  let sent = 0; // finished sentences already checked

  try {
    const stream = streamModel(a.question, p.hits, a.history, a.modelName);
    for await (const piece of stream) {
      raw += piece;
      const finished = finishedSentences(raw);
      for (const s of finished.slice(sent)) yield* checked(s, p.hits);
      sent = finished.length;
    }
  } catch (error) {
    if (!(error instanceof LLMUnavailable)) throw error;
    yield { type: 'done', answer: finishAnswer(p.base, 'unavailable', p.hits) };
    return;
  }
  const reply = parseModelReply(raw.trim());
  yield { type: 'done', answer: finishAnswer(p.base, reply, p.hits) };
}

/** A sentence goes out only if a found passage backs it. */
function* checked(sentence: string, hits: Hit[]): Generator<StreamEvent> {
  for (const s of checkSentences(sentence, hits).kept)
    yield { type: 'sentence', ...s };
}
