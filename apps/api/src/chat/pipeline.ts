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
  LLMUnavailable,
  MODEL_REPLY_SCHEMA,
  parseModelReply,
  quoteInPassage,
  type ChatAnswer,
  type ChatMsg,
  type Source,
} from '@esg/shared';
import type { Principal } from '../auth.js';
import { search, type Hit } from '../search.js';

export const NOT_FOUND_TEXT = 'I could not find this in the trained data.';
// below this, retrieval counts as empty -> not_found (tune on the test set)
const MIN_RELEVANCE = 0.35;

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
  const hits = (await search(a.principal, a.question)).filter(
    (h) => h.score >= MIN_RELEVANCE,
  );
  if (hits.length === 0)
    return { ...base, answer: NOT_FOUND_TEXT, status: 'not_found' };

  const ctx = hits.map((h) => ({
    file: h.file.fileName,
    page: h.passage.pageStart,
    sheet: h.passage.sheet,
    rows: h.passage.rows,
    text: h.passage.text,
  }));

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
      answer: "I can only help with ESG and your organisation's documents.",
      status: 'refused',
    };
  }

  // status "answered": every quote must really be in the passage it names
  const body = reply.answer;
  const sources: Source[] = [];
  for (const c of reply.citations) {
    const hit = hits[c.source - 1];
    if (hit)
      sources.push(
        toSource(
          c.source,
          hit,
          c.quote,
          quoteInPassage(c.quote, hit.passage.text),
        ),
      );
  }

  const verified = new Set(sources.filter((s) => s.checked).map((s) => s.id));
  if (verified.size === 0)
    return { ...base, answer: NOT_FOUND_TEXT, status: 'not_found' };
  const cited = new Set(
    [...body.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])),
  );
  const allCitedVerified = [...cited].every((n) => verified.has(n));

  return {
    ...base,
    answer: body.trim(),
    status: allCitedVerified ? 'answered' : 'partial',
    sources: sources.filter((s) => s.checked),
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
