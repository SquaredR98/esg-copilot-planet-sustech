/**
 * What: an error that carries the HTTP status to send.
 * Called by: services and middleware: `throw new HttpError(404, 'not found')`.
 * Calls: nothing. middleware/error-handler.ts turns it into the reply.
 *
 * Example:
 *   throw new HttpError(401, 'Invalid email or password')
 *   -> reply 401 { "error": "Invalid email or password" }
 *
 * Why a class: services stay free of `res`; they just throw, and one place
 * (error-handler.ts) decides what the client sees.
 */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** optional reasons, e.g. [{ path: 'page', message: 'Expected number' }] */
    readonly issues?: { path: string; message: string }[],
  ) {
    super(message);
    this.name = 'HttpError';
  }
}
