/**
 * What: the shape of the login request and reply.
 * Called by: auth.routes.ts (checks the body), auth.service.ts (types).
 *
 * Example request:  { "email": "admin@org01.test", "password": "…" }
 * Example reply:    { "accessToken": "eyJhbGciOiJIUzI1NiIs…",
 *                     "user": { "email": "admin@org01.test", "role": "admin",
 *                               "customerId": "org01",
 *                               "customerName": "Northwind Components",
 *                               "accessGroups": ["all_staff", "finance"] } }
 */
import { z } from 'zod';

export const LoginBody = z.object({
  email: z.email().max(200),
  password: z.string().min(1).max(200),
});
export type LoginBody = z.infer<typeof LoginBody>;

export interface LoginReply {
  accessToken: string;
  user: {
    email: string;
    role: 'admin' | 'analyst';
    customerId: string;
    customerName: string;
    accessGroups: string[];
  };
}
