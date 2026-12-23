/**
 * What: the login rules. Email + password in, token out.
 * Called by: auth.controller.ts.
 * Calls: auth.repository.ts (find user), @esg/shared/password (scrypt check),
 *   token.service.ts (sign), audit (log every attempt).
 *
 * Example (good password):
 *   login({ email: 'Admin@Org01.test', password: '…', ip: '127.0.0.1',
 *           requestId: 'req_21c617b5' })
 *   -> { accessToken: 'eyJ…', user: { email: 'admin@org01.test',
 *        role: 'admin', customerId: 'org01',
 *        customerName: 'Northwind Components', … } }
 *      + activity log row { action: 'login', userId: 'u_3a53…' }
 * Example (wrong password OR unknown email):
 *   -> throws HttpError(401, 'Invalid email or password')
 *      + activity log row { action: 'login_failed' }
 *
 * Security choices:
 * - The same message for unknown email and wrong password: nobody can probe
 *   which emails have accounts.
 * - An unknown email is still checked against DUMMY_HASH, so both cases take
 *   the same time (~45 ms) and timing gives nothing away either.
 * - Unknown emails are NOT written to the log (that would store personal
 *   data typed by strangers); customerId is 'unknown' then.
 */
import { HttpError } from '../../common/http-error.js';
import { DUMMY_HASH, verifyPassword } from '@esg/shared/password';
import { recordEvent } from '../audit/index.js';
import type { LoginBody, LoginReply } from './auth.schemas.js';
import { findUserByEmail } from './auth.repository.js';
import { signToken } from './token.service.js';

const INVALID = 'Invalid email or password';

interface LoginAttempt extends LoginBody {
  ip: string;
  requestId: string;
}

export async function login(a: LoginAttempt): Promise<LoginReply> {
  const row = await findUserByEmail(a.email.toLowerCase());
  const user = row?.user;
  const passwordOk = await verifyPassword(
    a.password,
    user?.passwordHash ?? DUMMY_HASH,
  );
  const detail = { ip: a.ip, requestId: a.requestId };

  if (!row || !user?.passwordHash || !passwordOk) {
    await recordEvent({
      customerId: user?.customerId ?? 'unknown',
      userId: user?.id ?? null,
      action: 'login_failed',
      detail,
    });
    throw new HttpError(401, INVALID);
  }

  await recordEvent({
    customerId: user.customerId,
    userId: user.id,
    action: 'login',
    detail,
  });
  return {
    accessToken: signToken(user),
    user: {
      email: user.email,
      role: user.role,
      customerId: user.customerId,
      customerName: row.customerName,
      accessGroups: user.accessGroups,
    },
  };
}
