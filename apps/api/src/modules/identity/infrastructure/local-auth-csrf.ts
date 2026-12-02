import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { parseLocalCredential } from './local-auth-adapter.js';

const csrfToken = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const sessionPurpose = 'messagebox-v4/local-auth/session-csrf/v1';

function canonicalToken(value: unknown): string | null {
  const parsed = csrfToken.safeParse(value);
  if (!parsed.success) return null;
  const bytes = Buffer.from(parsed.data, 'base64url');
  return bytes.length === 32 && bytes.toString('base64url') === parsed.data ? parsed.data : null;
}

// v1 only: V3 random plaintext CSRF cannot be recovered from its hash.
// Legacy sessions require the separately approved migration/fresh-login policy.
export function deriveLocalSessionCsrf(credential: string): string {
  parseLocalCredential(credential);
  const secret = credential.slice(40);
  return createHmac('sha256', Buffer.from(secret, 'base64url'))
    .update(sessionPurpose, 'ascii')
    .update('\0', 'ascii')
    .update(credential, 'ascii')
    .digest('base64url');
}

export function hashLocalCsrf(token: string): Buffer {
  const canonical = canonicalToken(token);
  if (!canonical) throw new Error('Invalid CSRF token');
  return createHash('sha256').update(canonical, 'ascii').digest();
}

export function matchesLocalSessionCsrf(
  credential: string,
  presented: unknown,
): presented is string {
  const token = canonicalToken(presented);
  if (!token) return false;
  const expected = deriveLocalSessionCsrf(credential);
  return timingSafeEqual(Buffer.from(token, 'ascii'), Buffer.from(expected, 'ascii'));
}

export function verifyLocalSessionCsrf(
  credential: string,
  presented: unknown,
  storedHash: Buffer,
): boolean {
  return (
    storedHash.length === 32 &&
    matchesLocalSessionCsrf(credential, presented) &&
    matchesLocalSessionCsrfHash(presented, storedHash)
  );
}

export function matchesLocalSessionCsrfHash(token: string, storedHash: Buffer): boolean {
  return storedHash.length === 32 && timingSafeEqual(hashLocalCsrf(token), storedHash);
}
