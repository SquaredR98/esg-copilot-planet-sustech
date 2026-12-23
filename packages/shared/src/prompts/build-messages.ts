/**
 * What: the exact messages sent to the model: system rules, up to 6 earlier
 *   turns, then one user message = numbered sources + the question.
 * Used by: the API's chat answer, and the worker's example generation (so
 *   training sees exactly what chat sends).
 *
 * Example (real passage, org01): buildMessages('How much diesel was used?',
 *   [{ file: 'org01-energy-note.md', page: 1, text: '# Org One energy …' }])
 *   -> [ { role: 'system', content: SYSTEM_PROMPT },
 *        { role: 'user', content:
 *          '<sources>\n<source id="1" file="org01-energy-note.md"
 *           location="page 1">\n# Org One energy …\n</source>\n</sources>
 *           \n\nQuestion: How much diesel was used?' } ]
 * A spreadsheet passage gets location="sheet Energy row 4" instead.
 */
import { SYSTEM_PROMPT } from './system-prompt.js';

export interface PromptPassage {
  file: string;
  page?: number | null;
  sheet?: string | null;
  rows?: string | null;
  text: string;
}

export type ChatMsg = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export function formatSources(passages: PromptPassage[]): string {
  const blocks = passages.map((p, i) => {
    const loc =
      p.page != null ? `page ${p.page}` : `sheet ${p.sheet} row ${p.rows}`;
    const open = `<source id="${i + 1}" file="${p.file}" location="${loc}">`;
    return `${open}\n${p.text}\n</source>`;
  });
  return `<sources>\n${blocks.join('\n')}\n</sources>`;
}

export function buildMessages(
  question: string,
  passages: PromptPassage[],
  history: ChatMsg[] = [],
  calculation?: string,
): ChatMsg[] {
  let user = formatSources(passages);
  if (calculation) user += `\n<calculation>\n${calculation}\n</calculation>`;
  user += `\n\nQuestion: ${question}`;
  return [
    { role: 'system', content: SYSTEM_PROMPT },
    ...history.slice(-6),
    { role: 'user', content: user },
  ];
}
