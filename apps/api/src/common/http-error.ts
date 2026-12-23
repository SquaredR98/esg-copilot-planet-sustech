/**
 * What: an error that carries the HTTP status to send.
 * Called by: services and middleware: `throw new HttpError(404, 'not found')`.
 * Calls: nothing. middleware/error-handler.ts turns it into the reply.
 *
 * Example:
 *   throw new HttpError(401, 'Invalid email or password')
 *   -> reply 401 { "error": "Invalid email or password" }
 *   throw new HttpError(409, 'quality_gate_failed', undefined,
 *     { new: { overall: 0.6 }, current: { overall: 0.68 } })
 *   -> reply 409 { "error": "quality_gate_failed", "new": {…}, "current": {…} }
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
    /** extra fields for the reply, e.g. { new: {…}, current: {…} } */
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}
