import { describe, expect, it } from 'vitest';
import { deriveLocalSessionCsrf, hashLocalCsrf } from './local-auth-csrf.js';
import {
  createLocalBootstrapCredential,
  deriveLocalBootstrapCsrf,
  hashLocalBootstrapCredential,
  verifyLocalBootstrapCsrf,
} from './local-auth-bootstrap-credential.js';
const first = `b1.${Buffer.alloc(32, 1).toString('base64url')}`;
const second = `b1.${Buffer.alloc(32, 2).toString('base64url')}`;
describe('local bootstrap credentials', () => {
  it('creates independent canonical 256 bit credentials', () => {
    const credential = createLocalBootstrapCredential();
    expect(credential).toMatch(/^b1\.[A-Za-z0-9_-]{43}$/);
    expect(hashLocalBootstrapCredential(credential)).toMatch(/^[a-f0-9]{64}$/);
    expect(createLocalBootstrapCredential()).not.toBe(credential);
  });
  it('restores bound CSRF without storing plaintext', () => {
    const token = deriveLocalBootstrapCsrf(first);
    expect(deriveLocalBootstrapCsrf(first)).toBe(token);
    expect(verifyLocalBootstrapCsrf(first, token)).toBe(true);
    expect(hashLocalCsrf(token)).toHaveLength(32);
  });
  it('rejects another bootstrap token', () => {
    expect(verifyLocalBootstrapCsrf(second, deriveLocalBootstrapCsrf(first))).toBe(false);
  });
  it('separates authenticated session purpose', () => {
    const session = `v1.10000000-0000-4000-8000-000000000001.${Buffer.alloc(32, 1).toString('base64url')}`;
    expect(verifyLocalBootstrapCsrf(first, deriveLocalSessionCsrf(session))).toBe(false);
  });
  it.each(['', 'b1.short', first + '=', first.replace('b1.', 'v1.'), first.slice(0, -1) + 'F'])(
    'rejects malformed credentials case %#',
    (credential) => {
      expect(() => hashLocalBootstrapCredential(credential)).toThrow();
    },
  );
  it.each([undefined, null, [], '', 'x'.repeat(43), deriveLocalBootstrapCsrf(first) + '='])(
    'rejects malformed CSRF case %#',
    (token) => {
      expect(verifyLocalBootstrapCsrf(first, token)).toBe(false);
    },
  );
});
