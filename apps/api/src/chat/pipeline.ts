/**
 * Answer flow:  question -> retrieve -> LLM -> verify quotes -> ChatAnswer
 *
 * TODO (Day 1-2):
 *  - calculation intent ("How many tCO2e is 50,000 kWh in India?") -> run calc
 *    helpers BEFORE the LLM and pass the result in <calculation>; return it in
 *    helperCalls
 *  - follow-ups ("And for diesel?") -> rewrite the question using history
 *    before searching
 *  - streaming (SSE): stream the answer text, then send verified sources at the
 *    end
 *  - sentence-level removal/marking of statements whose citation failed
 *    verification
 */
import {
  buildMessages,
  chat,
  bestQuote,
  MIN_WORD_SUPPORT,
  splitSentences,
  wordSupport,
  isSmallTalk,
  SMALL_TALK_TEXT,
  LLMUnavailable,
  MODEL_REPLY_SCHEMA,
  NOT_FOUND_TEXT,
  OFF_TOPIC_TEXT,
  parseModelReply,
  quoteInPassage,
  type ChatAnswer,
  type ChatMsg,
  type Source,
} from '@esg/shared';
import type { Principal } from '../auth.js';
import { search, toPromptPassage, type Hit } from '@esg/shared/db';

// Best search score below this = nothing relevant -> not_found. Measured on
// 23 Dec: greetings/off-topic topped out at 0.591, ESG questions started at
// 0.663 (see planning step 012). Re-tune on the test set.
export const MIN_RELEVANCE = 0.6;

interface Args {
  principal: Principal;
  question: string;
  // Ollama model to call (base tag, or customer version name)
  modelName: string;
  modelVersion: string;
  requestId: string;
  history?: ChatMsg[];
}

export async function answer(a: Args): Promise<ChatAnswer> {
  const base = {
    modelVersion: a.modelVersion,
    requestId: a.requestId,
    sources: [] as Source[],
    helperCalls: [],
  };
  if (isSmallTalk(a.question))
    return { ...base, answer: SMALL_TALK_TEXT, status: 'needs_clarification' };
  // Gate on the BEST match: if nothing is close in meaning, nothing is
  // relevant. Keyword hits may score lower and still be the right page.
  const hits = await search(a.principal, a.question);
  if (Math.max(0, ...hits.map((h) => h.score)) < MIN_RELEVANCE)
    return { ...base, answer: NOT_FOUND_TEXT, status: 'not_found' };

  const ctx = hits.map(toPromptPassage);

  let raw: string;
  try {
    raw = (
      await chat(buildMessages(a.question, ctx, a.history), a.modelName, {
        schema: MODEL_REPLY_SCHEMA,
      })
    ).trim();
  } catch (e) {
    if (!(e instanceof LLMUnavailable)) throw e;
    // Degraded mode: AI down -> still return the most relevant passages,
    // clearly labelled.
    return {
      ...base,
      status: 'partial',
      answer: 'The AI is unavailable right now. These passages look relevant:',
      sources: hits
        .slice(0, 3)
        .map((h, i) => toSource(i + 1, h, h.passage.text.slice(0, 200), true)),
    };
  }

  // The reply is JSON (forced by the schema). Broken reply -> not found.
  const reply = parseModelReply(raw);
  if (!reply || reply.status === 'not_found')
    return { ...base, answer: NOT_FOUND_TEXT, status: 'not_found' };
  if (reply.status === 'clarify')
    return {
      ...base,
      answer: reply.answer.trim(),
      status: 'needs_clarification',
    };
  if (reply.status === 'off_topic') {
    return {
      ...base,
      answer: OFF_TOPIC_TEXT,
      status: 'refused',
    };
  }

  // status "answered". The model's [n] and quotes are only hints: a small
  // model rarely copies text exactly. The server decides what is shown:
  //  1. each answer sentence must be backed by ONE retrieved passage
  //     (numbers present, most words present: verify.ts wordSupport);
  //  2. its citation quote is that passage's best sentence, or the model's
  //     own quote when it really is in that passage;
  //  3. unbacked sentences are removed (partial); none left -> not_found.
  const modelQuote = new Map<number, string>();
  for (const c of reply.citations) {
    const hit = hits[c.source - 1];
    if (hit && quoteInPassage(c.quote, hit.passage.text))
      modelQuote.set(c.source, c.quote);
  }

  const kept: string[] = [];
  const dropped: string[] = [];
  const quotes = new Map<number, string>(); // source no -> quote shown
  for (const raw of splitSentences(reply.answer)) {
    const sentence = raw.replace(/\s*\[\d+\]/g, '').trim();
    if (!sentence) continue;
    // The passage that backs it best; the model's own [n] wins ties.
    const hinted = new Set(
      [...raw.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])),
    );
    let bestN = 0;
    let bestScore = MIN_WORD_SUPPORT;
    hits.forEach((h, i) => {
      const score =
        wordSupport(sentence, h.passage.text) + (hinted.has(i + 1) ? 0.01 : 0);
      if (score >= bestScore) [bestN, bestScore] = [i + 1, score];
    });
    if (!bestN) {
      dropped.push(sentence);
      continue;
    }
    if (!quotes.has(bestN))
      quotes.set(
        bestN,
        modelQuote.get(bestN) ??
          bestQuote(sentence, hits[bestN - 1]!.passage.text),
      );
    kept.push(`${sentence} [${bestN}]`);
  }
  if (kept.length === 0)
    return {
      ...base,
      answer: NOT_FOUND_TEXT,
      status: 'not_found',
      removedStatements: dropped,
    };

  const sources = [...quotes.entries()]
    .sort(([a], [b]) => a - b)
    .map(([n, quote]) =>
      toSource(
        n,
        hits[n - 1]!,
        quote,
        quoteInPassage(quote, hits[n - 1]!.passage.text),
      ),
    )
    .filter((s) => s.checked);
  return {
    ...base,
    answer: kept.join(' '),
    status: dropped.length === 0 ? 'answered' : 'partial',
    sources,
    removedStatements: dropped,
  };
}

function toSource(n: number, h: Hit, quote: string, checked: boolean): Source {
  const loc =
    h.passage.pageStart != null
      ? `?page=${h.passage.pageStart}`
      : `?sheet=${h.passage.sheet}&row=${h.passage.rows}`;
  return {
    id: n,
    file: h.file.fileName,
    fileSha256: h.file.sha256.slice(0, 12),
    page: h.passage.pageStart,
    sheet: h.passage.sheet,
    rows: h.passage.rows,
    quote,
    openUrl: `/api/files/${h.file.id}/view${loc}`,
    checked,
  };
}
