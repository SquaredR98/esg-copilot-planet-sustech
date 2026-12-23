/**
 * Password hashing for the demo login (Node only, not for the browser).
 * scrypt: a deliberately slow, memory-hard hash, built into Node. Each
 * password gets its own random salt, so equal passwords have different
 * hashes. Stored format: scrypt$N$r$p$<salt base64>$<hash base64>
 * Production replaces passwords with OIDC (the company's single sign-on).
 */
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const N = 16384; // cost: CPU/memory work per hash
const R = 8;
const P = 1;
const KEY_BYTES = 64;

function derive(
  password: string,
  salt: Buffer,
  n: number,
  r: number,
  p: number,
): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, KEY_BYTES, { N: n, r, p }, (err, key) =>
      err ? reject(err) : resolve(key),
    ),
  );
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, N, R, P);
  return ['scrypt', N, R, P, salt.toString('base64'), key.toString('base64')]
    .map(String)
    .join('$');
}

/** True only if `password` produces the stored hash. Never throws. */
export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const [kind, n, r, p, salt, hash] = stored.split('$');
  if (kind !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64');
  const key = await derive(
    password,
    Buffer.from(salt, 'base64'),
    Number(n),
    Number(r),
    Number(p),
  );
  // constant-time compare: the time taken doesn't reveal matching bytes
  return key.length === expected.length && timingSafeEqual(key, expected);
}

/**
 * A real hash of a random password: checked when the email is unknown, so a
 * wrong email takes as long as a wrong password (no account probing).
 */
export const DUMMY_HASH = await hashPassword(randomBytes(16).toString('hex'));
