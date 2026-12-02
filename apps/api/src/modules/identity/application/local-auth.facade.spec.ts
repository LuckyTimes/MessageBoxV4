import { describe, expect, it, vi } from 'vitest';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { WorkspaceFacade } from '#modules/workspaces';
import type { LocalSessionEvidence } from '../domain/local-auth.js';
import type { MembershipState } from '../domain/memberships.js';
import { IdentityFacade } from './memberships.js';
import { LocalSessionReader } from './local-auth.js';
import { CurrentLocalAuthentication } from './local-auth.facade.js';

const session: LocalSessionEvidence = {
  sessionId: 'session-a',
  tenantId: 'tenant-a',
  userId: 'user-a',
  membershipId: 'member-a',
  credentialHash: 'private-hash',
  credentialRevision: 1n,
  authRevision: 2n,
  membershipRevision: 3n,
  rowVersion: 4n,
  expiresAt: '2026-11-10T00:00:00.000000Z',
  revokedAt: null,
};
const member: MembershipState = {
  tenantId: 'tenant-a',
  userId: 'user-a',
  membershipId: 'member-a',
  email: 'synthetic@example.invalid',
  name: 'Synthetic',
  role: 'manager',
  userEnabled: true,
  membershipEnabled: true,
  hasOwnerGrant: false,
  hasUsableLocalCredential: true,
  configVersion: 1n,
  membershipRevision: 3n,
  credentialRevision: 1n,
  authRevision: 2n,
};
const scope: TransactionScope = {
  tenantId: 'tenant-a',
  operationId: 'synthetic-verifier-test',
  locks: [
    {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: 'tenant-a',
      resourceId: 'tenant-a',
      mode: 'shared',
    },
  ],
};
const unused = (): Promise<never> => Promise.reject(new Error('Unused fake operation'));
class ReaderStub extends LocalSessionReader {
  requireCurrentCsrf = vi
    .fn<LocalSessionReader['requireCurrentCsrf']>()
    .mockRejectedValue(new Error('Mutation CSRF is not configured by this read-only fixture'));
  csrfToken(): string {
    throw new Error('Not used by admission tests');
  }
  findByCookie = vi.fn<LocalSessionReader['findByCookie']>().mockResolvedValue(session);
  findForReadMutation = unused;
  findCurrent = vi
    .fn<LocalSessionReader['findCurrent']>()
    .mockResolvedValue({ session, isUnexpired: true });
}
class RunnerStub extends TransactionRunner {
  isOpen = true;
  run: TransactionRunner['run'] = unused;
  withSessionLocks: TransactionRunner['withSessionLocks'] = unused;
  runWithSessionLocks: TransactionRunner['runWithSessionLocks'] = unused;
  withSavepoint: TransactionRunner['withSavepoint'] = unused;
  assertSessionActive(): void {
    throw new Error('Unused fake operation');
  }
  assertActive(input: TransactionScope) {
    if (input !== scope || !this.isOpen) throw new Error('Scope unavailable');
    return { tenantId: 'tenant-a', actorId: 'user-a' };
  }
}
class IdentityStub extends IdentityFacade {
  revokeSessions(): Promise<MembershipState> {
    throw new Error('Local authentication fixture does not implement session revocation');
  }
  findMembership = vi.fn<IdentityFacade['findMembership']>().mockResolvedValue(member);
  findMemberships: IdentityFacade['findMemberships'] = unused;
  updateMembership: IdentityFacade['updateMembership'] = unused;
}
class WorkspaceStub extends WorkspaceFacade {
  prepareInactive(): Promise<never> {
    return Promise.reject(new Error('Not used by session admission'));
  }
  activateProvisioning(): Promise<never> {
    return Promise.reject(new Error('Not used by session admission'));
  }

  requireActive = vi.fn<WorkspaceFacade['requireActive']>().mockResolvedValue({
    tenantId: 'tenant-a',
    namespaceId: 'tenant-a',
    lifecycleRevision: 1,
  });
  getLifecycle: WorkspaceFacade['getLifecycle'] = unused;
  changeState: WorkspaceFacade['changeState'] = unused;
}
function setup() {
  const reader = new ReaderStub();
  const runner = new RunnerStub();
  const identity = new IdentityStub();
  const workspace = new WorkspaceStub();
  return {
    reader,
    runner,
    identity,
    workspace,
    verifier: new CurrentLocalAuthentication(reader, runner, identity, workspace),
  };
}

describe('opaque local session admission verifier', () => {
  it('resolves only its own privately minted entry proof', async () => {
    const { verifier } = setup();
    const proof = await verifier.verifyCookie('synthetic-cookie');

    expect(verifier.resolve(proof)).toEqual({ tenantId: 'tenant-a', actorId: 'user-a' });
    expect(() => verifier.resolve({ tenantId: 'tenant-a', actorId: 'user-a' })).toThrow(
      'Session unavailable.',
    );
    expect(() => verifier.resolve({ ...proof })).toThrow('Session unavailable.');
  });

  it('does not trust a proof minted by another verifier instance', async () => {
    const proof = await setup().verifier.verifyCookie('synthetic-cookie');

    expect(() => setup().verifier.resolve(proof)).toThrow('Session unavailable.');
  });

  it('cannot mint proof from missing or already revoked candidates', async () => {
    const { reader, verifier } = setup();
    reader.findByCookie
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...session, revokedAt: '2026-11-09T00:00:00.000000Z' });

    await expect(verifier.verifyCookie('missing')).rejects.toThrow('Session unavailable.');
    await expect(verifier.verifyCookie('revoked')).rejects.toThrow('Session unavailable.');
  });

  it('revalidates nonconsumingly so the runner can check again before commit', async () => {
    const { verifier, reader } = setup();
    const proof = await verifier.verifyCookie('synthetic-cookie');

    await verifier.revalidate(scope, proof);
    await verifier.revalidate(scope, proof);
    expect(reader.findCurrent).toHaveBeenCalledTimes(2);
  });

  it('denies a session that expires between initial admission and final validation', async () => {
    const { verifier, reader } = setup();
    const proof = await verifier.verifyCookie('synthetic-cookie');
    await verifier.revalidate(scope, proof);
    reader.findCurrent.mockResolvedValue({ session, isUnexpired: false });

    await expect(verifier.revalidate(scope, proof)).rejects.toThrow('Session unavailable.');
  });

  it('denies revoked current sessions even when entry evidence was valid', async () => {
    const { verifier, reader } = setup();
    const proof = await verifier.verifyCookie('synthetic-cookie');
    reader.findCurrent.mockResolvedValue({
      session: { ...session, revokedAt: '2026-11-09T00:00:00.000000Z' },
      isUnexpired: true,
    });

    await expect(verifier.revalidate(scope, proof)).rejects.toThrow('Session unavailable.');
  });

  it('denies substituted session identity on the same tenant', async () => {
    const { verifier, reader } = setup();
    const proof = await verifier.verifyCookie('synthetic-cookie');
    reader.findCurrent.mockResolvedValue({
      session: { ...session, sessionId: 'other-session' },
      isUnexpired: true,
    });

    await expect(verifier.revalidate(scope, proof)).rejects.toThrow('Session unavailable.');
  });

  it('denies changed issue-time revision instead of rebasing it', async () => {
    const { verifier, reader } = setup();
    const proof = await verifier.verifyCookie('synthetic-cookie');
    reader.findCurrent.mockResolvedValue({
      session: { ...session, authRevision: 3n },
      isUnexpired: true,
    });

    await expect(verifier.revalidate(scope, proof)).rejects.toThrow('Session unavailable.');
  });

  it('denies disabled current membership or changed membership revision', async () => {
    const { verifier, identity } = setup();
    const proof = await verifier.verifyCookie('synthetic-cookie');
    identity.findMembership
      .mockResolvedValueOnce({ ...member, membershipEnabled: false })
      .mockResolvedValueOnce({ ...member, membershipRevision: 4n });

    await expect(verifier.revalidate(scope, proof)).rejects.toThrow('Session unavailable.');
    await expect(verifier.revalidate(scope, proof)).rejects.toThrow('Session unavailable.');
  });

  it('requires current active workspace and does not hide its failure', async () => {
    const { verifier, workspace } = setup();
    const proof = await verifier.verifyCookie('synthetic-cookie');
    workspace.requireActive.mockRejectedValue(new Error('Workspace unavailable'));

    await expect(verifier.revalidate(scope, proof)).rejects.toThrow('Workspace unavailable');
  });

  it('rejects cloned and closed scopes before querying current facts', async () => {
    const { verifier, runner, reader } = setup();
    const proof = await verifier.verifyCookie('synthetic-cookie');

    await expect(verifier.revalidate({ ...scope }, proof)).rejects.toThrow('Scope unavailable');
    runner.isOpen = false;
    await expect(verifier.revalidate(scope, proof)).rejects.toThrow('Scope unavailable');
    expect(reader.findCurrent).not.toHaveBeenCalled();
  });

  it('checks the scope again after awaiting current facts', async () => {
    const { verifier, reader, runner } = setup();
    const proof = await verifier.verifyCookie('synthetic-cookie');
    reader.findCurrent.mockImplementation(() => {
      runner.isOpen = false;
      return Promise.resolve({ session, isUnexpired: true });
    });

    await expect(verifier.revalidate(scope, proof)).rejects.toThrow('Scope unavailable');
  });
});
