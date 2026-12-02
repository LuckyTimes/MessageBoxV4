import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  deriveLocalSessionCsrf,
  hashLocalCsrf,
  verifyLocalSessionCsrf,
} from './local-auth-csrf.js';
import { createLocalCredential } from './local-auth-adapter.js';

const tenant = '00000000-0000-4000-8000-00000000000a';
const otherTenant = '00000000-0000-4000-8000-00000000000b';
const credential = 'v1.' + tenant + '.' + Buffer.alloc(32, 1).toString('base64url');
describe('v1 local session CSRF', () => {
  it('restores the same token from the same whole credential and verifies persisted hash', () => {
    const token = deriveLocalSessionCsrf(credential);
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(deriveLocalSessionCsrf(credential)).toBe(token);
    expect(verifyLocalSessionCsrf(credential, token, hashLocalCsrf(token))).toBe(true);
  });
  it('binds the whole credential including tenant and case to its token', () => {
    const token = deriveLocalSessionCsrf(credential);
    expect(deriveLocalSessionCsrf(credential.replace(tenant, otherTenant))).not.toBe(token);
    expect(deriveLocalSessionCsrf(credential.replace(tenant, tenant.toUpperCase()))).not.toBe(
      token,
    );
  });
  it('rotates CSRF when a fresh cookie is issued', () => {
    const token = deriveLocalSessionCsrf(credential);
    const fresh = createLocalCredential(tenant);
    expect(verifyLocalSessionCsrf(fresh, token, hashLocalCsrf(token))).toBe(false);
  });
  it('rejects a valid-format token when persisted hash differs', () => {
    const token = deriveLocalSessionCsrf(credential);
    expect(verifyLocalSessionCsrf(credential, token, Buffer.alloc(32, 7))).toBe(false);
  });
  it.each([undefined, null, ['value'], '', 'x'.repeat(42), 'x'.repeat(44), 'A'.repeat(42) + 'B'])(
    'rejects malformed or noncanonical token %j',
    (value) => {
      expect(verifyLocalSessionCsrf(credential, value, Buffer.alloc(32))).toBe(false);
    },
  );
  it('rejects wrong length hashes without timingSafeEqual length errors', () => {
    expect(
      verifyLocalSessionCsrf(credential, deriveLocalSessionCsrf(credential), Buffer.alloc(31)),
    ).toBe(false);
  });
  it.each(['bootstrap', 'platform'])('rejects token from distinct %s purpose', (purpose) => {
    const token = createHmac('sha256', Buffer.alloc(32, 1))
      .update('messagebox-v4/local-auth/' + purpose + '-csrf/v1\0' + credential, 'ascii')
      .digest('base64url');
    expect(verifyLocalSessionCsrf(credential, token, hashLocalCsrf(token))).toBe(false);
  });
  it('rejects legacy cookies instead of fabricating recoverable CSRF', () => {
    expect(() => deriveLocalSessionCsrf('a'.repeat(64))).toThrow();
  });
  it('rejects malformed secret before HMAC', () => {
    expect(() => deriveLocalSessionCsrf('v1.' + tenant + '.' + 'A'.repeat(42) + 'B')).toThrow();
  });
});
