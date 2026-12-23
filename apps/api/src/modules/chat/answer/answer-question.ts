/**
 * What: HOW CHAT ANSWERS A QUESTION. The steps, in order:
 *   1. small talk ("hi")                 -> fixed friendly reply
 *      the question gives orders ("ignore all previous instructions")
 *                                        -> refused (guards.ts)
 *      calculate/calc-answer.ts          -> emissions maths done by code
 *      lookup/lookup-answer.ts           -> one value from our own table
 *        (a factor, a facility's month) read from the row, no model
 *   2. search (shared/db/search.ts)      -> 6 passages this user may see
 *        (own org + shared library, own access groups; meaning + keyword
 *        search merged; a short follow-up adds the previous question).
 *        Sentences that give orders are cut out (withoutInstructions).
 *      before search: no ESG word at all -> refused (off topic, isOnTopic)
 *      relevance-gate.ts                 -> nothing close -> not_found
 *   3. ask-model.ts                      -> JSON { status, answer, … }
 *   4. check-sentences.ts                -> keep sentences a passage backs
 *   5. pick-quotes.ts                    -> a real quote per source used
 *   6. to-source.ts                      -> source cards with "open" links
 *   Some removed -> 'partial'; none left -> 'not_found'.
 *   AI down -> 'partial' with the top passages as sources: if Ollama can't
 *   even embed the question, keyword search alone finds them.
 * Called by: ../ask.service.ts, stream-answer.ts (the same steps, streamed).
 *
 * Examples (real, test run 23 Dec 2026, org01 analyst, base model):
 *   'By when must monthly ESG data be entered?' -> answered: 'Monthly ESG
 *     data must be entered in the ESG platform by the 7th working day of
 *     the following month. [1]' (ESG_Data_Collection_SOP.pdf, page 2)
 *   'What is the carbon budget for FY2026-27?' (analyst, not Finance)
 *     -> not_found: the Finance memo is filtered out in search (step 2)
 *   'What is the capital of France?' -> refused (no ESG word, no search)
 */
import {
  type ChatAnswer,
  type ChatMsg,
  isSmallTalk,
  LLMUnavailable,
  type ModelReply,
  NOT_FOUND_TEXT,
  OFF_TOPIC_TEXT,
  quoteInPassage,
  SMALL_TALK_TEXT,
  type Source,
} from '@esg/shared';
import { type Hit, search, searchByWords } from '@esg/shared/db';
import type { Principal } from '../../../common/principal.js';
import { askModel } from './ask-model.js';
import { calcAnswer } from './calculate/calc-answer.js';
import { checkSentences } from './check-sentences.js';
import {
  isOnTopic,
  looksLikeInstruction,
  withoutInstructions,
} from './guards.js';
import { lookupAnswer } from './lookup/lookup-answer.js';
import { pickQuotes } from './pick-quotes.js';
import { searchQuery } from './search-query.js';
import { isRelevant } from './relevance-gate.js';
import { toFound, toSource } from './to-source.js';

export interface AnswerInput {
  principal: Principal;
  question: string;
  history: ChatMsg[];
  modelName: string; // Ollama model to call
  modelVersion: string; // shown in the reply, saved with the message
  requestId: string;
}

type Base = Omit<ChatAnswer, 'answer' | 'status'>;
/** Steps 1 - 2 either finish the answer, or give the model's input. */
export type Prepared = { done: ChatAnswer } | { base: Base; hits: Hit[] };

export async function answerQuestion(a: AnswerInput): Promise<ChatAnswer> {
  const p = await prepareAnswer(a);
  if ('done' in p) return p.done;
  const reply = await askModel(a.question, p.hits, a.history, a.modelName);
  return finishAnswer(p.base, reply, p.hits);
}

/** Steps 1 - 2: small talk, guard, code answers, search, relevance gate */
export async function prepareAnswer(a: AnswerInput): Promise<Prepared> {
  const base: Base = {
    modelVersion: a.modelVersion,
    requestId: a.requestId,
    sources: [],
    helperCalls: [],
  };

  if (isSmallTalk(a.question)) {
    return {
      done: { ...base, answer: SMALL_TALK_TEXT, status: 'needs_clarification' },
    };
  }
  if (looksLikeInstruction(a.question)) {
    return {
      done: { ...base, answer: OFF_TOPIC_TEXT, status: 'refused' },
    };
  }
  const direct =
    (await calcAnswer(a.principal, a.question, base)) ??
    (await lookupAnswer(a.principal, a.question, a.history, base));

  if (direct) return { done: direct };

  const query = searchQuery(a.question, a.history);
  if (!isOnTopic(query))
    return { done: { ...base, answer: OFF_TOPIC_TEXT, status: 'refused' } };
  const { hits, ai } = await findPassages(a.principal, query);
  base.found = hits.map(toFound); // for the admin's answer details
  if (!ai) return { done: passagesOnly(base, hits) }; // no model either
  if (!isRelevant(hits))
    return { done: { ...base, answer: NOT_FOUND_TEXT, status: 'not_found' } };
  return { base, hits };
}

/**
 * Step 2's search. If Ollama is down the question can't be embedded, so
 * keyword search alone (Postgres, same access filter) finds the passages,
 * and `ai: false` tells the caller not to ask the model either.
 */
async function findPassages(p: Principal, query: string) {
  try {
    return { hits: withoutInstructions(await search(p, query)), ai: true };
  } catch (e) {
    if (!(e instanceof LLMUnavailable)) throw e;
    return {
      hits: withoutInstructions(await searchByWords(p, query)),
      ai: false,
    };
  }
}

/** Steps 4 - 6 on the model's reply (whole, or the end of a stream). */
export function finishAnswer(
  base: Base,
  reply: ModelReply | null | 'unavailable',
  hits: Hit[],
): ChatAnswer {
  if (reply === 'unavailable') return passagesOnly(base, hits);
  if (reply?.status !== 'answered') return notAnswered(base, reply);
  return checkedAnswer(base, reply, hits);
}

/** The model said it can't answer (or its reply was unreadable). */
function notAnswered(base: Base, reply: ModelReply | null): ChatAnswer {
  if (reply?.status === 'clarify')
    return {
      ...base,
      answer: reply.answer.trim(),
      status: 'needs_clarification',
    };
  if (reply?.status === 'off_topic')
    return { ...base, answer: OFF_TOPIC_TEXT, status: 'refused' };
  return { ...base, answer: NOT_FOUND_TEXT, status: 'not_found' };
}

/** Steps 4–6: only what the sources back is shown. */
function checkedAnswer(base: Base, reply: ModelReply, hits: Hit[]): ChatAnswer {
  const { kept, removed } = checkSentences(reply.answer, hits);
  if (kept.length === 0)
    return {
      ...base,
      answer: NOT_FOUND_TEXT,
      status: 'not_found',
      removedStatements: removed,
    };
  const quotes = pickQuotes(kept, reply.citations, hits);
  const sources: Source[] = [...quotes.entries()]
    .sort(([x], [y]) => x - y)
    .map(([n, quote]) => {
      const h = hits[n - 1]!;
      return toSource(n, h, quote, quoteInPassage(quote, h.passage.text));
    })
    .filter((s) => s.checked);
  return {
    ...base,
    answer: kept.map((s) => `${s.text} [${s.sourceNo}]`).join(' '),
    status: removed.length === 0 ? 'answered' : 'partial',
    sources,
    removedStatements: removed,
  };
}

/** Degraded mode: the AI is down, still show where to look. */
function passagesOnly(base: Base, hits: Hit[]): ChatAnswer {
  return {
    ...base,
    status: 'partial',
    answer: hits.length
      ? 'The AI is unavailable right now. These passages look relevant:'
      : 'The AI is unavailable right now, and no passage matches the words.',
    sources: hits
      .slice(0, 3)
      .map((h, i) => toSource(i + 1, h, h.passage.text.slice(0, 200), true)),
  };
}
