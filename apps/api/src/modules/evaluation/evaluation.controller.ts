/**
 * What: HTTP in/out for test runs.
 * Called by: evaluation.routes.ts.
 * Calls: run-tests.service.ts, evaluation.repository.ts.
 *
 *   POST /api/models/org01-esg-v3/test-runs -> 202 { started:
 *     'org01-esg-v3' }; the run continues in the background (about 5 min
 *     for 61 questions); 409 if a run is already going
 *   GET  /api/models/org01-esg-v3/test-runs -> { running: null,
 *     runs: [{ id: 'tr_…', testSetVersion, scores, exampleAnswers, … }] }
 *   Another organisation's model -> 404. exampleAnswers holds only the
 *   caller's own organisation's answers (some questions are asked as
 *   org02 to test separation; org01 must never see those replies).
 */
import { env } from '@esg/shared';
import type { Request, Response } from 'express';
import { HttpError } from '../../common/http-error.js';
import { principalOf, type Principal } from '../../common/principal.js';
import * as repo from './evaluation.repository.js';
import { runningModel, runTests } from './run-tests.service.js';

/** Own models and the shared base model only. */
async function visibleModel(p: Principal, id: string) {
  const m = await repo.findModel(id);
  const owners = [p.customerId, env().SHARED_CUSTOMER_ID];
  if (!m || !owners.includes(m.customerId))
    throw new HttpError(404, 'not found');
  return m;
}

export async function start(req: Request, res: Response) {
  const m = await visibleModel(principalOf(req), String(req.params.id));
  if (runningModel())
    throw new HttpError(409, `tests are running for ${runningModel()}`);
  runTests(m.id).catch((e) => console.error('test run failed', m.id, e));
  res.status(202).json({ started: m.id });
}

export async function list(req: Request, res: Response) {
  const p = principalOf(req);
  const m = await visibleModel(p, String(req.params.id));
  const runs = (await repo.listRuns(m.id)).map((r) => ({
    ...r,
    exampleAnswers: (r.exampleAnswers as { customerId?: string }[]).filter(
      (a) => a.customerId === p.customerId,
    ),
  }));
  res.json({ running: runningModel(), runs });
}
