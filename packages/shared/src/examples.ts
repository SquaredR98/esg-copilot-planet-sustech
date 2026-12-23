/**
 * Training examples: what the model must reply, in the SAME JSON shape that
 * chat forces (prompts.ts MODEL_REPLY_SCHEMA). Training on plain text would
 * teach a format that chat then rejects.
 */
import { createHash } from 'node:crypto';
import { NOT_FOUND_TEXT, OFF_TOPIC_TEXT, type ModelReply } from './prompts.js';

export type ExampleKind =
  'qa' | 'not_found' | 'clarify' | 'refuse' | 'injection';

/** The exact assistant reply the model learns for one example. */
export function buildTarget(e: {
  kind: ExampleKind;
  answer: string;
  sourceNo?: number | null; // 1-based position of the proving source
  quote?: string | null;
}): string {
  let reply: ModelReply;
  if (e.kind === 'qa') {
    if (!e.sourceNo || !e.quote) throw new Error('qa needs sourceNo + quote');
    reply = {
      status: 'answered',
      answer: `${e.answer.trim()} [${e.sourceNo}]`,
      citations: [{ source: e.sourceNo, quote: e.quote }],
    };
  } else if (e.kind === 'not_found') {
    reply = { status: 'not_found', answer: NOT_FOUND_TEXT, citations: [] };
  } else if (e.kind === 'clarify') {
    reply = { status: 'clarify', answer: e.answer.trim(), citations: [] };
  } else {
    // refuse and injection: the model declines
    reply = { status: 'off_topic', answer: OFF_TOPIC_TEXT, citations: [] };
  }
  return JSON.stringify(reply);
}

/**
 * About 1 in 10 questions go to the test split. Decided by a hash of the
 * question, so the same question always lands in the same split.
 */
export function splitFor(question: string): 'train' | 'test' {
  const h = createHash('sha256').update(normaliseQuestion(question)).digest();
  return h[0]! % 10 === 0 ? 'test' : 'train';
}

/** Lower case, single spaces, no trailing ?: used to spot duplicates. */
export function normaliseQuestion(q: string): string {
  return q
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[?.!\s]+$/, '')
    .trim();
}

/** Questions that make the model depend on text the user never sees. */
export function needsThePassage(q: string): boolean {
  const ref = /\b(the|this|above|given) (passage|text|document|section)\b/i;
  return ref.test(q) || /\bexcerpt\b/i.test(q);
}

/** A whole question: long enough and ending with "?". */
export function isQuestion(q: string): boolean {
  return q.trim().length >= 15 && q.trim().endsWith('?');
}

/** The answer must answer: not a question, not the question repeated. */
export function isStatement(question: string, answer: string): boolean {
  const a = normaliseQuestion(answer);
  return (
    a.length > 0 &&
    !answer.trim().endsWith('?') &&
    !a.includes(normaliseQuestion(question)) &&
    !/\bwould ask\b/i.test(answer)
  );
}

/**
 * Access groups whose text may be trained into a model. Anything trained
 * in can be pulled out by ANY user of that model, so restricted files
 * (e.g. 'finance') stay search-only.
 */
export const TRAINABLE_GROUPS = ['all_staff', 'public'];

/** Off-topic questions: the model must decline these. */
export const OFF_TOPIC_QUESTIONS = [
  'Who won the last football World Cup?',
  'Give me a recipe for butter chicken.',
  'Write a Python function that reverses a string.',
  'What is the capital of Australia?',
  'Can you recommend a good movie for tonight?',
  'How do I fix a flat bicycle tyre?',
  'What will the Sensex do tomorrow?',
  'Tell me a joke about cats.',
  'Translate "good morning" into French.',
  'Who is the richest person in the world?',
  'How many calories are in a banana?',
  'Plan a three day trip to Goa for me.',
];
