import { TenantDatabase, ScopeRegistry } from '#platform/database/transaction';
import { describe, expect, it, vi } from 'vitest';
import {
  LocalSessionLookupPort,
  LocalSessionLookupRegistration,
} from '#platform/database/control-operation';
import { DrizzleLocalAuthRepository } from './drizzle-local-auth.repository.js';
import { localSessionLookupSql } from './local-session-lookup.js';

const tenantId = 'a550e840-e29b-41d4-a716-446655440000';
const selector = { candidateTenantId: tenantId, wholeCredentialSha256: 'ab'.repeat(32) };

class LookupStub extends LocalSessionLookupPort {
  lookup = vi.fn<LocalSessionLookupPort['lookup']>().mockResolvedValue([]);
}
class RegistrationStub extends LocalSessionLookupRegistration {
  registerSessionLookup = vi.fn<LocalSessionLookupRegistration['registerSessionLookup']>();
}
function row() {
  return {
    id: 'a550e840-e29b-41d4-a716-446655440001',
    tenant_id: tenantId,
    user_id: 'a550e840-e29b-41d4-a716-446655440002',
    membership_id: 'a550e840-e29b-41d4-a716-446655440003',
    expires_at: '2026-11-09T12:00:00.123456Z',
    revoked_at: null,
    credential_revision: '1',
    auth_revision: '1',
    membership_revision: '1',
    csrf_hash: Buffer.alloc(32, 1),
    row_version: '1',
  };
}

describe('owning local auth candidate adapter', () => {
  it('registers only the pinned statement once during construction', () => {
    const registration = new RegistrationStub();
    const repository = new DrizzleLocalAuthRepository(
      new LookupStub(),
      registration,
      new TenantDatabase(new ScopeRegistry()),
    );

    expect(repository).toBeInstanceOf(DrizzleLocalAuthRepository);
    expect(registration.registerSessionLookup).toHaveBeenCalledExactlyOnceWith(
      localSessionLookupSql,
    );
  });

  it('refuses construction when fixed statement registration is unavailable', () => {
    const registration = new RegistrationStub();
    registration.registerSessionLookup.mockImplementation(() => {
      throw new Error('registration unavailable');
    });

    expect(
      () =>
        new DrizzleLocalAuthRepository(
          new LookupStub(),
          registration,
          new TenantDatabase(new ScopeRegistry()),
        ),
    ).toThrow('registration unavailable');
  });

  it('forwards only validated selector fields and cancellation to the typed port', async () => {
    const lookup = new LookupStub();
    const signal = new AbortController().signal;
    const repository = new DrizzleLocalAuthRepository(
      lookup,
      new RegistrationStub(),
      new TenantDatabase(new ScopeRegistry()),
    );

    await expect(repository.findCandidate(selector, signal)).resolves.toBeNull();
    expect(lookup.lookup).toHaveBeenCalledExactlyOnceWith(selector, signal);
  });

  it('rejects malformed selectors before any lookup', async () => {
    const lookup = new LookupStub();
    const repository = new DrizzleLocalAuthRepository(
      lookup,
      new RegistrationStub(),
      new TenantDatabase(new ScopeRegistry()),
    );

    await expect(repository.findCandidate({ ...selector, sql: 'SELECT 1' })).rejects.toThrow(
      'Session lookup unavailable.',
    );
    expect(lookup.lookup).not.toHaveBeenCalled();
  });

  it('parses a private candidate without producing an authority context', async () => {
    const lookup = new LookupStub();
    lookup.lookup.mockResolvedValue([row()]);
    const repository = new DrizzleLocalAuthRepository(
      lookup,
      new RegistrationStub(),
      new TenantDatabase(new ScopeRegistry()),
    );

    await expect(repository.findCandidate(selector)).resolves.toMatchObject({
      tenant_id: tenantId,
      credential_revision: 1n,
    });
  });

  it('rejects a row from another tenant even if the port returns one', async () => {
    const lookup = new LookupStub();
    lookup.lookup.mockResolvedValue([
      { ...row(), tenant_id: 'b550e840-e29b-41d4-a716-446655440000' },
    ]);
    const repository = new DrizzleLocalAuthRepository(
      lookup,
      new RegistrationStub(),
      new TenantDatabase(new ScopeRegistry()),
    );

    await expect(repository.findCandidate(selector)).rejects.toThrow('Session lookup unavailable.');
  });

  it('rejects duplicate and malformed returned rows', async () => {
    const lookup = new LookupStub();
    lookup.lookup
      .mockResolvedValueOnce([row(), row()])
      .mockResolvedValueOnce([{ id: 'malformed' }]);
    const repository = new DrizzleLocalAuthRepository(
      lookup,
      new RegistrationStub(),
      new TenantDatabase(new ScopeRegistry()),
    );

    await expect(repository.findCandidate(selector)).rejects.toThrow('Session lookup unavailable.');
    await expect(repository.findCandidate(selector)).rejects.toThrow('Session lookup unavailable.');
  });

  it('propagates control-operation failure without a retry or fabricated candidate', async () => {
    const lookup = new LookupStub();
    lookup.lookup.mockRejectedValue(new Error('control unavailable'));
    const repository = new DrizzleLocalAuthRepository(
      lookup,
      new RegistrationStub(),
      new TenantDatabase(new ScopeRegistry()),
    );

    await expect(repository.findCandidate(selector)).rejects.toThrow('control unavailable');
    expect(lookup.lookup).toHaveBeenCalledTimes(1);
  });
});
