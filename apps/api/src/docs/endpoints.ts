/**
 * What: every API endpoint in one list, with who may call it and the zod
 *   schema of its body or query. /docs (Swagger) is built from this.
 * Called by: openapi.ts. Checked by docs.test.ts: a route that exists in
 *   app.ts but is missing here fails the tests.
 *
 * Example entry:
 *   { method: 'post', path: '/api/datasets/:datasetId/files', tag: 'datasets',
 *     who: 'admin', summary: 'Upload a file …', upload: true }
 */
import { z, type ZodType } from 'zod';
import { ActivityQuery, AnswersQuery } from '../modules/admin/admin.schemas.js';
import { LoginBody } from '../modules/auth/auth.schemas.js';
import * as chat from '../modules/chat/chat.schemas.js';
import * as data from '../modules/data/data.schemas.js';
import * as ex from '../modules/examples/examples.schemas.js';
import { PublishRequest } from '../modules/models/models.schemas.js';
import * as training from '../modules/training/training.schemas.js';

export interface Endpoint {
  method: 'get' | 'post' | 'patch' | 'delete';
  path: string; // Express style, :param
  tag: string;
  who: 'anyone' | 'signed-in' | 'admin';
  summary: string;
  body?: ZodType;
  query?: ZodType;
  upload?: boolean; // multipart: file + accessGroup
}

const e = (
  method: Endpoint['method'],
  path: string,
  who: Endpoint['who'],
  summary: string,
  extra: Partial<Endpoint> = {},
): Endpoint => ({ method, path, who, summary, tag: tagOf(path), ...extra });

/** '/api/training-jobs/:id' -> 'training-jobs' (groups the docs page). */
function tagOf(path: string) {
  return path.split('/')[2] ?? 'other';
}

const EXAMPLES = '/api/versions/:versionId/examples';
const ASK = '/api/conversations/:id/messages';
const ASK_STREAM = `${ASK}/stream`; // server-sent events
const ASKED = { body: chat.AskRequest };

export const ENDPOINTS: Endpoint[] = [
  e('post', '/api/auth/login', 'anyone', 'Sign in; returns a 1-hour token', {
    body: LoginBody,
  }),
  e('post', '/api/auth/logout', 'anyone', 'Sign out; clears the cookie'),
  e('get', '/api/datasets', 'admin', 'Datasets of my organisation'),
  e('post', '/api/datasets', 'admin', 'Create a dataset', {
    body: data.CreateDatasetBody,
  }),
  e('get', '/api/datasets/:id', 'admin', 'Dataset, versions, current files'),
  e(
    'post',
    '/api/datasets/:datasetId/files',
    'admin',
    'Upload a file: new version + background reading',
    { upload: true },
  ),
  e(
    'delete',
    '/api/files/:fileId',
    'admin',
    'Delete a file: retires every version that used it',
  ),
  e(
    'get',
    '/api/files/:fileId/view',
    'signed-in',
    'Open a source file (chat source links)',
    { query: data.ViewQuery },
  ),
  e('get', '/api/library', 'signed-in', 'Shared ESG library files'),
  e(
    'post',
    `${EXAMPLES}/generate`,
    'admin',
    'Generate training examples (background job)',
    { body: ex.GenerateExamplesRequest },
  ),
  e('get', EXAMPLES, 'admin', 'Examples (20 a page), counts, progress', {
    query: ex.ListQuery,
  }),
  e(
    'post',
    `${EXAMPLES}/approve-all`,
    'admin',
    'Approve every example waiting for review',
  ),
  e(
    'post',
    `${EXAMPLES}/upload`,
    'admin',
    'Upload own Q&A pairs (.jsonl or .csv, Appendix C.2)',
    { upload: true },
  ),
  e(
    'patch',
    '/api/examples/:id',
    'admin',
    'Edit, approve or remove one example',
    { body: ex.ExamplePatch },
  ),
  e(
    'get',
    '/api/training-estimate',
    'admin',
    'Usable examples, time, cost, quota',
    { query: training.EstimateQuery },
  ),
  e('get', '/api/training-jobs', 'admin', 'Training jobs, newest first'),
  e(
    'post',
    '/api/training-jobs',
    'admin',
    'Start training (header Idempotency-Key)',
    { body: training.StartTrainingRequest },
  ),
  e('get', '/api/training-jobs/:id', 'signed-in', 'One job, log tail'),
  e('post', '/api/training-jobs/:id/cancel', 'admin', 'Cancel a job'),
  e('get', '/api/models', 'signed-in', 'Model versions with scores'),
  e(
    'post',
    '/api/models/:id/publish',
    'admin',
    'Publish or roll back (quality gate)',
    { body: PublishRequest },
  ),
  e(
    'post',
    '/api/models/:id/test-runs',
    'admin',
    'Run the test set on a model (background, ~5 min)',
  ),
  e(
    'get',
    '/api/models/:id/test-runs',
    'signed-in',
    "Test runs: scores + your organisation's answers",
  ),
  e('post', '/api/conversations', 'signed-in', 'Start a conversation', {
    body: chat.StartConversationBody,
  }),
  e('post', ASK, 'signed-in', 'Ask: answer with checked sources', ASKED),
  e('post', ASK_STREAM, 'signed-in', 'Ask, streamed (sentences, done)', ASKED),
  e('post', '/api/messages/:id/feedback', 'signed-in', 'Thumbs up / down', {
    body: chat.FeedbackRequest,
  }),
  e('get', '/api/admin/overview', 'admin', 'Usage of the last 14 days'),
  e('get', '/api/admin/activity', 'admin', 'Activity log, newest first', {
    query: ActivityQuery,
  }),
  e('get', '/api/admin/answers', 'admin', 'Chat answers with details', {
    query: AnswersQuery,
  }),
];

/** For the docs page: the zod schema as JSON Schema (request side). */
export const jsonSchemaOf = (s: ZodType) => z.toJSONSchema(s, { io: 'input' });
