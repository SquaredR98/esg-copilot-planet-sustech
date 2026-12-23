/**
 * What: HOW CHAT ANSWERS A QUESTION. The steps, in order:
 *   1. small talk ("hi", "thanks")      -> fixed friendly reply, no search
 *   2. search (shared/db/search.ts)     -> 6 passages this user may see:
 *        own org + shared library, only their access groups; meaning
 *        (embeddings) and keywords (Postgres full text) merged
 *      relevance-gate.ts                -> nothing close? "not found"
 *   3. ask-model.ts                     -> JSON { status, answer, citations }
 *        not_found / clarify / off_topic are passed on as they are
 *   4. check-sentences.ts               -> keep sentences a passage backs
 *   5. pick-quotes.ts                   -> a real quote per source used
 *   6. to-source.ts                     -> source cards with "open" links
 *   Some sentences removed -> 'partial' (removed ones are listed).
 *   None left -> 'not_found'. Ollama down -> top passages, 'partial'.
 * Called by: ../ask.service.ts.
 *
 * Example: (real reply, 23 Dec 2026, org01 analyst, base model)
 *   answerQuestion({ question: 'How much electricity did both plants use
 *     in FY2025-26, and how much came from solar?', … })
 *   -> { status: 'answered',
 *        answer: 'The total electricity consumed across both plants was
 *          12,480 MWh in FY2025-26, of which 3,120 MWh came from rooftop
 *          solar. [1]',
 *        sources: [{ id: 1, file: 'org01-energy-note.md', page: 1,
 *          quote: 'Total electricity consumed across both plants was …',
 *          openUrl: '/api/files/f_908e9356ce0d/view?page=1',
 *          checked: true }],
 *        removedStatements: [], modelVersion: 'base', … }
 *   'What is the capital of France?' -> not_found at step 2 (best 0.539)
 *   'How much water did the Pune plant withdraw?' -> the model invents
 *     "1,000 kilolitres"; step 4 removes it -> not_found
 */
import {
  type ChatAnswer,
  type ChatMsg,
  isSmallTalk,
  type ModelReply,
  NOT_FOUND_TEXT,
  OFF_TOPIC_TEXT,
  quoteInPassage,
  SMALL_TALK_TEXT,
  type Source,
} from '@esg/shared';
import { type Hit, search } from '@esg/shared/db';
import type { Principal } from '../../../common/principal.js';
import { askModel } from './ask-model.js';
import { checkSentences } from './check-sentences.js';
import { pickQuotes } from './pick-quotes.js';
import { isRelevant } from './relevance-gate.js';
import { toSource } from './to-source.js';

export interface AnswerInput {
  principal: Principal;
  question: string;
  history: ChatMsg[];
  modelName: string; // Ollama model to call
  modelVersion: string; // shown in the reply, saved with the message
  requestId: string;
}

type Base = Omit<ChatAnswer, 'answer' | 'status'>;

export async function answerQuestion(a: AnswerInput): Promise<ChatAnswer> {
  const base: Base = {
    modelVersion: a.modelVersion,
    requestId: a.requestId,
    sources: [],
    helperCalls: [],
  };
  if (isSmallTalk(a.question))
    return { ...base, answer: SMALL_TALK_TEXT, status: 'needs_clarification' };
  const hits = await search(a.principal, a.question);
  if (!isRelevant(hits))
    return { ...base, answer: NOT_FOUND_TEXT, status: 'not_found' };

  const reply = await askModel(a.question, hits, a.history, a.modelName);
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
    answer: 'The AI is unavailable right now. These passages look relevant:',
    sources: hits
      .slice(0, 3)
      .map((h, i) => toSource(i + 1, h, h.passage.text.slice(0, 200), true)),
  };
}
