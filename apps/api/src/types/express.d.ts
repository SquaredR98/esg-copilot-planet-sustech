/**
 * What: the two fields our middleware adds to every Express request.
 *   req.id        set by middleware/request-id.ts, e.g. 'req_86b8ccbe'
 *   req.principal set by middleware/authenticate.ts (signed-in routes only)
 * Read them in controllers with `req.id` and `principalOf(req)`.
 */
import type { Principal } from '../common/principal.js';

declare global {
  namespace Express {
    interface Request {
      // `id` is declared by pino-http (set in middleware/request-id.ts)
      principal?: Principal;
    }
  }
}

export {};
