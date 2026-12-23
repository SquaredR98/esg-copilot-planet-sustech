/**
 * What: one log line per request (method, url, status, time, request id).
 * Called by: app.ts, right after request-id.ts.
 * Calls: pino-http.
 *
 * Example log line (JSON, shortened):
 *   {"level":30,"reqId":"req_86b8ccbe","req":{"method":"POST",
 *    "url":"/api/auth/login","headers":{"authorization":"[Redacted]"}},
 *    "res":{"statusCode":200},"responseTime":41}
 *
 * Why redact: the Authorization header holds the login token; anyone who can
 * read logs must not be able to act as the user.
 */
import { pinoHttp } from 'pino-http';

export const requestLogger = pinoHttp({
  level: process.env.VITEST ? 'silent' : 'info', // quiet test output
  genReqId: (req) => (req as unknown as { id: string }).id,
  redact: ['req.headers.authorization'],
});
