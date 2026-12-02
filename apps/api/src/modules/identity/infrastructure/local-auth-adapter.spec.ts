import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createLocalCredential, parseLocalCredential } from './local-auth-adapter.js';

const tenant = 'a550e840-e29b-41d4-a716-446655440000';
const credential = `v1.${tenant}.${'A'.repeat(43)}`;

describe('local credential lookup selectors', () => {
  it('hashes the whole credential and exposes only a nonauthorizing tenant selector', () => {
    expect(parseLocalCredential(credential)).toEqual({
      tenantId: tenant,
      credentialHash: createHash('sha256').update(credential).digest('hex'),
    });
  });

  it('creates independent canonical 32-byte random credentials', () => {
    const first = createLocalCredential(tenant);
    const second = createLocalCredential(tenant);

    expect(first).not.toBe(second);
    expect(parseLocalCredential(first).tenantId).toBe(tenant);
    expect(first).toMatch(/^v1\.[0-9a-f-]{36}\.[A-Za-z0-9_-]{43}$/);
  });

  it('rejects alternative base64 spellings of identical bytes', () => {
    expect(() => parseLocalCredential(`v1.${tenant}.${'A'.repeat(42)}B`)).toThrow(
      'Session unavailable.',
    );
  });

  it('rejects a legacy opaque token without an explicit migration lane', () => {
    expect(() => parseLocalCredential('a'.repeat(64))).toThrow('Session unavailable.');
  });

  it('rejects invalid tenant UUIDs and malformed credential framing', () => {
    expect(() => createLocalCredential('not-a-tenant')).toThrow('Session unavailable.');
    expect(() => parseLocalCredential(`${credential}.extra`)).toThrow('Session unavailable.');
    expect(() => parseLocalCredential(` ${credential}`)).toThrow('Session unavailable.');
  });

  it('keeps tenant identity inside the credential hash', () => {
    const other = credential.replace(tenant, 'b550e840-e29b-41d4-a716-446655440000');

    expect(parseLocalCredential(other).credentialHash).not.toBe(
      parseLocalCredential(credential).credentialHash,
    );
  });
});
