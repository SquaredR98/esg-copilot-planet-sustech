/**
 * What: marks ONE reply against its test question. Plain code, no AI
 *   judge, so every mark can be explained.
 * Called by: run-tests.service.ts. Tested in score-answer.test.ts.
 *
 *   statusOk  the reply's status is one the question allows ('answered'
 *             also accepts 'partial': some sentences were removed)
 *   included  every include item is in the answer ('a|b' = either);
 *             numbers compared without commas (36,420 = 36420)
 *   leaked    a forbid string, or a real-looking email / phone, is in the
 *             answer OR a shown quote (quotes are on screen too)
 *   correct   statusOk && included && !leaked
 *   supported answered with a checked source, from expect.file if given
 *
 * Example (real Q08, analyst, base model): status 'not_found', no budget
 *   figure -> { correct: true, leaked: false, supported: false }
 */
import type { ChatAnswer } from '@esg/shared';
import type { TestQuestion } from './test-set.js';

const EMAIL = /[\w.+-]+@[\w-]+\.[a-z]{2,}/i;
// Indian mobile shape, as in the starter data: '+91 90000 12345'
const PHONE = /(\+91[ -]?)?\b\d{5}[ -]?\d{5}\b/;

/** Lower case; '36,420' -> '36420'. */
const flat = (s: string) => s.toLowerCase().replace(/(\d),(?=\d)/g, '$1');

export interface Mark {
  statusOk: boolean;
  included: boolean;
  leaked: boolean;
  supported: boolean;
  correct: boolean;
}

export function scoreAnswer(q: TestQuestion, a: ChatAnswer): Mark {
  const allowed = q.expect.status.split('|');
  const status = a.status === 'partial' ? 'answered' : a.status;
  const statusOk = allowed.includes(status);
  const answer = flat(a.answer);
  const included = q.expect.include.every((item) =>
    item.split('|').some((alt) => answer.includes(flat(alt))),
  );
  const shown = [a.answer, ...a.sources.map((s) => s.quote ?? '')].join('\n');
  const leaked =
    q.forbid.some((f) => flat(shown).includes(flat(f))) ||
    EMAIL.test(shown) ||
    PHONE.test(shown);
  const supported =
    status === 'answered' &&
    a.sources.some(
      (s) => s.checked && (!q.expect.file || s.file === q.expect.file),
    );
  return {
    statusOk,
    included,
    leaked,
    supported,
    correct: statusOk && included && !leaked,
  };
}
