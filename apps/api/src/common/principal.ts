/**
 * What: the signed-in caller ("principal"), as every module sees it.
 * Called by: middleware/authenticate.ts (creates it from the token),
 *   every controller (reads it with principalOf).
 * Calls: nothing.
 *
 * Example (admin of Northwind Components):
 *   { userId: 'u_3a53d5f3a867', customerId: 'org01', role: 'admin',
 *     accessGroups: ['all_staff', 'finance'] }
 *
 * Rule: customerId and accessGroups come ONLY from the verified token, never
 * from the URL or body, so a user can't ask for another organisation's data.
 */
import type { Request } from 'express';
import { HttpError } from './http-error.js';

export interface Principal {
  userId: string;
  customerId: string;
  role: 'admin' | 'analyst';
  accessGroups: string[];
}

/** The caller of a route behind `authenticate`; 401 if there is none. */
export function principalOf(req: Request): Principal {
  if (!req.principal) throw new HttpError(401, 'invalid token');
  return req.principal;
}
