/**
 * What: the ONE place that turns errors into replies. Runs last.
 * Called by: app.ts (after all routes). Express sends it every thrown error,
 *   including from async controllers (Express 5).
 * Calls: nothing (logs through req.log from request-logger.ts).
 *
 * Examples:
 *   throw new HttpError(404, 'file not found')
 *     -> 404 { error: 'file not found' }
 *   upload over MAX_UPLOAD_MB
 *     -> 413 { error: 'File too large' }
 *   body is not valid JSON
 *     -> 400 { error: 'Invalid JSON' }
 *   database is down (ECONNREFUSED)
 *     -> 500 { error: 'Internal error', requestId: 'req_6765525e' }
 *     and the full error goes to the log only.
 *
 * Why hide 5xx details: they can contain SQL, file paths or data (we saw a
 * Drizzle error leak SQL on 23 Dec). The request id links reply and log.
 */
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { MulterError } from 'multer';
import { HttpError } from '../common/http-error.js';

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof HttpError) {
    res
      .status(err.status)
      .json({ error: err.message, issues: err.issues, ...err.details });
    return;
  }
  // multer (uploads): too large -> 413, anything else about the form -> 400
  if (err instanceof MulterError) {
    const tooLarge = err.code === 'LIMIT_FILE_SIZE';
    res.status(tooLarge ? 413 : 400).json({ error: err.message });
    return;
  }
  // body-parser errors carry a 4xx status (bad JSON 400, too large 413)
  const status = (err as { status?: number }).status;
  if (status && status < 500) {
    res
      .status(status)
      .json({ error: status === 400 ? 'Invalid JSON' : err.message });
    return;
  }
  req.log.error({ err }, 'request failed');
  res.status(500).json({ error: 'Internal error', requestId: String(req.id) });
};

/** Any URL no module handles. */
export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ error: 'not found' });
};
