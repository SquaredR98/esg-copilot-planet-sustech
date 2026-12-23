/**
 * Auth module: login and login tokens. Other code uses ONLY these exports.
 *   auth.routes.ts      URLs (POST /api/auth/login)
 *   auth.controller.ts  HTTP in/out
 *   auth.service.ts     login rules (same error, same timing, audit)
 *   auth.repository.ts  SQL: find user by email
 *   auth.schemas.ts     request/reply shapes
 *   token.service.ts    sign / verify JWT
 *   session-cookie.ts   the HttpOnly login cookie (set, clear, read)
 */
export { authRouter } from './auth.routes.js';
export { tokenFromCookie } from './session-cookie.js';
export { signToken, verifyToken } from './token.service.js';
