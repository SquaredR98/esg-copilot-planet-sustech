/**
 * What: HTTP in/out for the Examples page. No rules here.
 * Called by: examples.routes.ts.
 * Calls: generate.service.ts, review.service.ts, edit-example.service.ts,
 *   upload-pairs.service.ts.
 *
 * Examples:
 *   POST  /api/versions/dsv_dd2b…/examples/generate {count:40} -> {jobId}
 *   GET   /api/versions/dsv_dd2b…/examples?kind=qa  -> {rows, total, …}
 *   POST  /api/versions/dsv_dd2b…/examples/approve-all -> {approved: 39}
 *   POST  /api/versions/dsv_dd2b…/examples/upload  file=@pairs.csv
 *         -> {added: 2, rejected: [{row: 3, reason: 'duplicate'}]}
 *   PATCH /api/examples/ex_b65cdd60087f {status:'approved'} -> {ok: true}
 */
import type { Request, Response } from 'express';
import type { z } from 'zod';
import { HttpError } from '../../common/http-error.js';
import { parseQuery } from '../../common/parse-query.js';
import { principalOf } from '../../common/principal.js';
import { editExample } from './edit-example.service.js';
import {
  type ExamplePatch,
  type GenerateExamplesRequest,
  ListQuery,
} from './examples.schemas.js';
import { startGeneration } from './generate.service.js';
import { approveAll, listExamples } from './review.service.js';
import { uploadPairs } from './upload-pairs.service.js';

const versionIdOf = (req: Request) => String(req.params.versionId);

export async function generate(req: Request, res: Response): Promise<void> {
  const body = req.body as z.infer<typeof GenerateExamplesRequest>;
  res.json(await startGeneration(principalOf(req), versionIdOf(req), body));
}

export async function list(req: Request, res: Response): Promise<void> {
  const q = parseQuery(ListQuery, req);
  const { customerId } = principalOf(req);
  res.json(await listExamples(customerId, versionIdOf(req), q));
}

export async function approve(req: Request, res: Response): Promise<void> {
  res.json(await approveAll(principalOf(req), versionIdOf(req)));
}

export async function edit(req: Request, res: Response): Promise<void> {
  const body = req.body as z.infer<typeof ExamplePatch>;
  const id = String(req.params.id);
  res.json(await editExample(principalOf(req), id, body));
}

export async function upload(req: Request, res: Response): Promise<void> {
  if (!req.file) throw new HttpError(400, 'attach the pairs file as "file"');
  res.json(await uploadPairs(principalOf(req), versionIdOf(req), req.file));
}
