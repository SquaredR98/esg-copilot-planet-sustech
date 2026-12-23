/**
 * What: edit, approve or remove one example. When the question or answer
 *   text changes, the two things the trainer reads are rebuilt:
 *   - prompt: the chat messages (system rules + the SAME sources as before
 *     + the new question), built by buildMessages, exactly as chat does
 *   - target: the JSON reply the model should learn, built by buildTarget
 * Called by: examples.controller.ts (PATCH /api/examples/:id).
 * Calls: examples.repository.ts, shared builders, audit.
 *
 * Example:
 *   editExample(admin, 'ex_b65cdd60087f', { answer: 'Total electricity
 *     consumed across both plants in FY2025-26 was 12,480 MWh.' })
 *   -> { ok: true }; target becomes
 *     {"status":"answered","answer":"Total electricity … 12,480 MWh. [1]",
 *      "citations":[{"source":1,"quote":"Total electricity consumed
 *        across both plants was 12,480 MWh in FY2025-26"}]}
 *   editExample(admin, 'ex_b65cdd60087f', { status: 'approved' })
 *   -> only the status changes (no rebuild, no 'example.edit' audit row)
 *
 * The quote is never edited here: it must stay a real sentence of the
 * source, or the model would learn to cite text that isn't there.
 */
import { buildMessages, buildTarget } from '@esg/shared';
import { toPromptPassage } from '@esg/shared/db';
import type { z } from 'zod';
import { HttpError } from '../../common/http-error.js';
import type { Principal } from '../../common/principal.js';
import { recordEvent } from '../audit/index.js';
import * as examples from './examples.repository.js';
import type { ExamplePatch } from './examples.schemas.js';

type Patch = z.infer<typeof ExamplePatch>;
type Example = NonNullable<Awaited<ReturnType<typeof examples.findOwnExample>>>;

export async function editExample(p: Principal, id: string, patch: Patch) {
  const ex = await examples.findOwnExample(id, p.customerId);
  if (!ex) throw new HttpError(404, 'not found');
  const question = patch.question ?? ex.question;
  const answer = patch.answer ?? ex.answer;
  const changes: examples.ExampleChanges = { status: patch.status };
  if (question !== ex.question || answer !== ex.answer) {
    Object.assign(changes, await rebuild(ex, question, answer));
    await recordEvent({
      customerId: p.customerId,
      userId: p.userId,
      action: 'example.edit',
      target: ex.id,
    });
  }
  await examples.updateExample(ex.id, changes);
  return { ok: true };
}

/** New prompt + target from the edited text and the ORIGINAL sources. */
async function rebuild(ex: Example, question: string, answer: string) {
  const context = await examples.findContextPassages(ex.contextIds);
  return {
    question,
    answer,
    prompt: buildMessages(question, context.map(toPromptPassage)),
    target: buildTarget({
      kind: ex.kind,
      answer,
      sourceNo: ex.sourceNo,
      quote: ex.quote,
    }),
  };
}
