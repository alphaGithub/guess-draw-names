import { createHash, randomBytes } from 'node:crypto';

export const RESET_LINK_TTL_MS = 15 * 60 * 1000;

/** Only the SHA-256 of a reset token is stored; the raw token lives only in the link. */
export function hashResetToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function newResetToken() {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: hashResetToken(token), expiresAt: new Date(Date.now() + RESET_LINK_TTL_MS) };
}

export function isWellFormedToken(token: unknown): token is string {
  return typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token);
}
