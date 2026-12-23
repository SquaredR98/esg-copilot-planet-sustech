/**
 * What: asks the teacher model (GEN_MODEL, qwen3:4b-instruct in Ollama) to
 *   write one question + answer + quote from a passage. Ollama is forced to
 *   reply in QA_SCHEMA's JSON shape, the same way chat forces its replies.
 * Called by: make-qa.ts.
 *
 * Example (real, from the org01 energy note):
 *   askTeacher('# Org One energy note FY2025-26\n\nTotal electricity …')
 *   -> { question: 'What was the total electricity consumed across both
 *          plants in FY2025-26?',
 *        answer: 'Total electricity consumed across both plants in
 *          FY2025-26 was 12,480 MWh.',
 *        quote: 'Total electricity consumed across both plants was
 *          12,480 MWh in FY2025-26' }
 *   -> null when the reply is not that JSON (counted 'no usable fact').
 * askTeacher(text, ['The question must contain "FAC-CHN".']) adds the
 *   notes after the passage (make-qa.ts writes them: the row's code, or
 *   "ask about a different fact than: …" for a long passage's second turn).
 */
import { z } from 'zod';
import { chat, env } from '@esg/shared';

const QA_SCHEMA = {
  type: 'object',
  required: ['question', 'answer', 'quote'],
  properties: {
    question: { type: 'string' },
    answer: { type: 'string' },
    quote: { type: 'string' },
  },
};
const QA = z.object({
  question: z.string(),
  answer: z.string(),
  quote: z.string(),
});
export type TeacherQa = z.infer<typeof QA>;

const TEACHER_RULES = [
  'You write training data for an ESG reporting assistant.',
  'Read the passage and return JSON with three fields:',
  '- question: one question the passage answers. It must make sense on its',
  '  own: name the subject (company, standard, principle or indicator).',
  '  Never mention "the passage" or "this document".',
  '- answer: the ANSWER to that question as a statement of fact, 1-2',
  '  sentences, using only facts from the passage. Never repeat the question.',
  '- quote: 12-200 characters copied EXACTLY from the passage that prove the',
  '  answer.',
  'Write every number exactly as the passage does: 36420 stays 36420 (no',
  'commas added), 12,480 stays 12,480. Never convert or round a number.',
  'Never include personal data or text like [EMAIL] or [PHONE].',
  'If the passage is one data row ("field: value; field: value"), the',
  "  question must contain the row's code exactly as written (e.g. FAC-CHN)",
  '  and its month or year, and ask about one of its values.',
  'If the passage has no usable fact (only headings, a contents list or a',
  'blank form), return an empty question.',
  '',
  'Example passage: "Scope 1 emissions are direct emissions from sources',
  'owned or controlled by the entity, such as fuel burnt in boilers."',
  'Example output: {"question": "What are Scope 1 emissions under BRSR?",',
  '"answer": "Scope 1 emissions are direct emissions from sources the entity',
  'owns or controls, such as fuel burnt in boilers.", "quote": "direct',
  'emissions from sources owned or controlled by the entity"}',
].join('\n');

export async function askTeacher(
  text: string,
  notes: string[] = [],
): Promise<TeacherQa | null> {
  const ask = notes.length ? `\n\n${notes.join('\n')}` : '';
  try {
    const raw = await chat(
      [
        { role: 'system', content: TEACHER_RULES },
        { role: 'user', content: `<passage>\n${text}\n</passage>${ask}` },
      ],
      env().GEN_MODEL,
      { schema: QA_SCHEMA, maxTokens: 400 },
    );
    const parsed = QA.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
