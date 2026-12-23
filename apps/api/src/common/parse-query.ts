/**
 * What: checks the URL query (?page=2&status=kept) against a zod schema and
 *   returns typed values. Used inside controllers.
 * Called by: controllers, e.g. examples.controller.ts.
 * Calls: zod.
 *
 * Example:
 *   GET /api/admin/activity?limit=2&before=13
 *   parseQuery(ActivityQuery, req) -> { limit: 2, before: 13 }
 *   GET /api/admin/activity?limit=abc
 *   -> throws HttpError(400, 'Invalid request',
 *        [{ path: 'limit', message: 'Invalid input: expected number…' }])
 *
 * Why not middleware like validateBody: in Express 5 `req.query` is
 * read-only, so the parsed values are returned instead of stored.
 */
import type { Request } from 'express';
import type { z, ZodType } from 'zod';
import { HttpError } from './http-error.js';

export function parseQuery<S extends ZodType>(
  schema: S,
  req: Request,
): z.infer<S> {
  const result = schema.safeParse(req.query);
  if (result.success) return result.data;
  throw new HttpError(
    400,
    'Invalid request',
    result.error.issues.map((i) => ({
      path: i.path.join('.'),
      message: i.message,
    })),
  );
}
