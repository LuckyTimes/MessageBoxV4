import { describe, expect, it } from 'vitest';
import {
  localSessionLookupParameters,
  localSessionTimestampMicroseconds,
  parseLocalSessionLookupRows,
} from './local-session-lookup.js';

const tenantId = 'a550e840-e29b-41d4-a716-446655440000';
function candidate() {
  return {
    id: 'a550e840-e29b-41d4-a716-446655440001',
    tenant_id: tenantId,
    user_id: 'a550e840-e29b-41d4-a716-446655440002',
    membership_id: 'a550e840-e29b-41d4-a716-446655440003',
    expires_at: '2026-11-09T12:00:00.123456Z',
    revoked_at: null,
    credential_revision: '9007199254740993',
    auth_revision: '2',
    membership_revision: '3',
    csrf_hash: Buffer.alloc(32, 1),
    row_version: '4',
  };
}
describe('private local session lookup boundary', () => {
  it('accepts only tenant and whole credential digest as fixed parameters', () => {
    expect(
      localSessionLookupParameters({
        candidateTenantId: tenantId,
        wholeCredentialSha256: 'ab'.repeat(32),
      }),
    ).toEqual([tenantId, Buffer.from('ab'.repeat(32), 'hex')]);
  });

  it('rejects SQL or purpose override input and incomplete digests', () => {
    expect(() =>
      localSessionLookupParameters({
        candidateTenantId: tenantId,
        wholeCredentialSha256: 'ab'.repeat(32),
        purpose: 'tenant',
      }),
    ).toThrow('Session lookup unavailable.');
    expect(() =>
      localSessionLookupParameters({ candidateTenantId: tenantId, wholeCredentialSha256: 'ab' }),
    ).toThrow('Session lookup unavailable.');
  });

  it('represents no matching row as null without manufacturing a principal', () => {
    expect(parseLocalSessionLookupRows([])).toBeNull();
  });

  it('preserves bigint revisions above JavaScript safe integer precision', () => {
    expect(parseLocalSessionLookupRows([candidate()])?.credential_revision).toBe(9007199254740993n);
  });

  it('rejects duplicate candidates and unsafe numeric revisions', () => {
    expect(() => parseLocalSessionLookupRows([candidate(), candidate()])).toThrow(
      'Session lookup unavailable.',
    );
    expect(() => parseLocalSessionLookupRows([{ ...candidate(), auth_revision: 2 }])).toThrow(
      'Session lookup unavailable.',
    );
  });

  it('rejects malformed bytes and invalid expiry data', () => {
    expect(() =>
      parseLocalSessionLookupRows([{ ...candidate(), csrf_hash: Buffer.alloc(31) }]),
    ).toThrow('Session lookup unavailable.');
    expect(() =>
      parseLocalSessionLookupRows([{ ...candidate(), expires_at: new Date('invalid') }]),
    ).toThrow('Session lookup unavailable.');
  });

  it('copies mutable driver bytes and preserves exact timestamp microseconds', () => {
    const source = candidate();
    const result = parseLocalSessionLookupRows([source]);
    source.csrf_hash.fill(0);

    expect(result?.csrf_hash).toEqual(Buffer.alloc(32, 1));
    expect(result?.expires_at).toBe('2026-11-09T12:00:00.123456Z');
  });

  it('retains revoked or expired facts without authenticating them', () => {
    const revokedAt = '2026-11-09T11:00:00.000001Z';

    expect(
      parseLocalSessionLookupRows([{ ...candidate(), revoked_at: revokedAt }])?.revoked_at,
    ).toEqual(revokedAt);
  });
  it('retains one-microsecond differences for future DB-clock expiry checks', () => {
    const before = localSessionTimestampMicroseconds('2026-11-09T12:00:00.123456Z');
    const after = localSessionTimestampMicroseconds('2026-11-09T12:00:00.123457Z');

    expect(after - before).toBe(1n);
  });
});
