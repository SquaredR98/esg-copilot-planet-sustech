/**
 * What: one log line per request (method, url, status, time, request id).
 * Called by: app.ts, right after request-id.ts.
 * Calls: pino-http.
 *
 * Example log line (JSON, shortened):
 *   {"level":30,"req":{"method":"GET","url":"/api/models"},
 *    "res":{"statusCode":200},"responseTime":4,"msg":"request completed"}
 *
 * Why no headers: the Authorization header holds the login token; anyone
 * who can read logs must not be able to act as the user. (Redacted too, in
 * case the serializer ever changes.)
 */
import { pinoHttp } from 'pino-http';

export const requestLogger = pinoHttp({
  level: process.env.VITEST ? 'silent' : 'info', // quiet test output
  genReqId: (req) => (req as unknown as { id: string }).id,
  redact: ['req.headers.authorization'],
  // Only what helps when reading logs; not every header of every request.
  serializers: {
    req: (req: { method: string; url: string }) => ({
      method: req.method,
      url: req.url,
    }),
    res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
  },
});
