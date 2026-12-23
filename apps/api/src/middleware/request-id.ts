/**
 * What: gives every request a short id and sends it back as X-Request-ID.
 * Called by: app.ts (first middleware, so logs and errors can use it).
 * Calls: nothing.
 *
 * Example: POST /api/auth/login -> req.id = 'req_86b8ccbe',
 *   reply header "X-Request-ID: req_86b8ccbe". The same id is in the log line,
 *   in a 500 reply ({ error: 'Internal error', requestId: 'req_86b8ccbe' })
 *   and in the stored chat trace, so one id finds everything about a request.
 */
import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

export const requestId: RequestHandler = (req, res, next) => {
  req.id = `req_${randomUUID().slice(0, 8)}`;
  res.setHeader('X-Request-ID', req.id);
  next();
};
