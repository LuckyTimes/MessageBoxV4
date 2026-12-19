import { afterEach, expect, it, vi } from 'vitest';
import { readCatalog, type AccountsAccess } from './requests';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('compares catalog UUIDs without letting case repeat or skip an account', async () => {
  const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const next = 'BBBBBBBB-BBBB-4BBB-8BBB-BBBBBBBBBBBB';
  const signal = new AbortController().signal;
  const access: AccountsAccess = {
    scope: { identity: 'test', signal },
    session: {
      state: 'authenticated',
      csrfToken: 'x'.repeat(43),
      expiresAt: '2027-01-01T00:00:00Z',
      principal: {
        tenantId: id,
        userId: id,
        membershipId: id,
        sessionId: id,
        authKind: 'local_cookie',
        purpose: 'cabinet',
        role: 'tenant_admin',
        hasOwnerGrant: false,
        membershipRevision: '1',
        credentialRevision: '1',
        authRevision: '1',
      },
    },
  };
  const account = {
    id,
    name: 'Channel',
    provider: 'telegram',
    enabled: true,
    archived: false,
    configVersion: 1,
    accountGeneration: 1,
    resourceRevision: 1,
    connected: null,
    readiness: 'unknown',
  };
  vi.stubGlobal(
    'fetch',
    vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ accounts: [account] }))
      .mockResolvedValueOnce(Response.json({ accounts: [{ ...account, id: next }] })),
  );

  await expect(readCatalog({ access, signal }, id.toUpperCase())).rejects.toMatchObject({
    kind: 'protocol',
  });
  await expect(readCatalog({ access, signal }, id)).resolves.toMatchObject({
    accounts: [{ id: next }],
  });
});
