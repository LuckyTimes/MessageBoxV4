import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { describe, expect, it, vi } from 'vitest';
import { PasswordCodecUnavailableError } from '../../application/password-codec.js';
import {
  PrivateCredentialCandidateLookup,
  credentialLookupParameters,
  requirePinnedEmailCollation,
  requireUniqueCredentialCandidate,
} from './credential-lookup.js';
describe('Private Identity lookup boundary', () => {
  it('starts during database unavailability and still rejects credential lookup', async () => {
    const failure = new DatabaseUnavailableError();
    const registerCredentialLookup = vi.fn();
    const candidate = new PrivateCredentialCandidateLookup(
      {
        normalizeEmail: vi.fn(),
        checkEmailCollation: vi.fn().mockRejectedValue(failure),
        lookup: vi.fn().mockRejectedValue(failure),
      },
      { registerCredentialLookup },
      { check: vi.fn().mockResolvedValue(false) },
    );

    await expect(candidate.onModuleInit()).resolves.toBeUndefined();
    expect(registerCredentialLookup).toHaveBeenCalledOnce();
    await expect(
      candidate.lookup({
        candidateTenantId: '10000000-0000-4000-8000-000000000001',
        email: 'x@example.test',
      }),
    ).rejects.toBe(failure);
  });

  it('preserves exact Unicode and spaces for PostgreSQL normalization', () => {
    expect(
      credentialLookupParameters({
        candidateTenantId: '10000000-0000-4000-8000-000000000001',
        email: ' ÄЯİ@example.test ',
      }),
    ).toEqual(['10000000-0000-4000-8000-000000000001', ' ÄЯİ@example.test ']);
  });
  it('rejects invalid tenant selectors and extra authority claims', () => {
    expect(() =>
      credentialLookupParameters({
        candidateTenantId: 'not-a-tenant-uuid',
        email: 'x@example.test',
      }),
    ).toThrow(PasswordCodecUnavailableError);
    expect(() =>
      credentialLookupParameters({
        candidateTenantId: '10000000-0000-4000-8000-000000000001',
        email: 'x@example.test',
        role: 'owner',
      }),
    ).toThrow(PasswordCodecUnavailableError);
  });
  it('refuses absent ambiguous or mismatched collation evidence', () => {
    expect(() => {
      requirePinnedEmailCollation([]);
    }).toThrow(PasswordCodecUnavailableError);
    expect(() => {
      requirePinnedEmailCollation([{ valid: false }]);
    }).toThrow(PasswordCodecUnavailableError);
    expect(() => {
      requirePinnedEmailCollation([{ valid: true }, { valid: true }]);
    }).toThrow(PasswordCodecUnavailableError);
    expect(() => {
      requirePinnedEmailCollation([{ valid: true }]);
    }).not.toThrow();
  });
  it('never chooses the first of multiple credential candidates', () => {
    expect(requireUniqueCredentialCandidate([])).toBeNull();
    expect(requireUniqueCredentialCandidate(['one'])).toBe('one');
    expect(() => requireUniqueCredentialCandidate(['one', 'two'])).toThrow(
      PasswordCodecUnavailableError,
    );
  });
  it('does not add a new per-email login length restriction', () => {
    const email = 'x'.repeat(321) + '@example.test';
    expect(
      credentialLookupParameters({
        candidateTenantId: '10000000-0000-4000-8000-000000000001',
        email,
      })[1],
    ).toBe(email);
  });
});
