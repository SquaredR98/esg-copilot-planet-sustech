/**
 * What: checks the JSON body against a zod schema before the controller runs;
 *   the controller then gets a clean, typed body.
 * Called by: routes files, e.g. validateBody(LoginBody).
 * Calls: zod.
 *
 * Example with LoginBody (email + password):
 *   { "email": "not-an-email", "password": "" }
 *   -> 400 { error: 'Invalid request',
 *            issues: [{ path: 'email', message: 'Invalid email address' },
 *                     { path: 'password', message: 'Too small: …' }] }
 *   { "email": "ADMIN@org01.test", "password": "…" } -> next(), req.body
 *   replaced by the parsed value.
 */
import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

export function validateBody(schema: ZodType): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({
        error: 'Invalid request',
        issues: result.error.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      });
      return;
    }
    req.body = result.data;
    next();
  };
}
