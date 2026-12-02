import { LocalAuthBootstrap, type LocalBootstrap } from './local-auth-bootstrap.js';
import { LocalPasswordLogin, type LocalPasswordLoginInput } from './local-password-login.js';
import { LocalPasswordLogout } from './local-password-logout.js';
import { LocalSessionRestore, type AuthenticatedLocalSession } from './local-auth.js';
import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { WorkspaceFacade } from '#modules/workspaces';
import {
  LocalAuthenticationUnavailableError,
  type LocalSessionEvidence,
} from '../domain/local-auth.js';
import type { MembershipState } from '../domain/memberships.js';
import { IdentityFacade } from './memberships.js';
import { LocalAuthenticationFacade, LocalSessionReader } from './local-auth.js';

interface MutationProof {
  readonly proof: object;
  readonly reference: LocalSessionEvidence;
  readonly csrfHash: Buffer;
  scope?: TransactionScope;
}

interface TerminalProof {
  readonly reference: LocalSessionEvidence;
  readonly scope: TransactionScope;
  active: boolean;
}

@Injectable()
export class CurrentLocalAuthentication extends LocalAuthenticationFacade {
  private readonly proofs = new WeakMap<object, LocalSessionEvidence>();
  private readonly terminalProofs = new WeakMap<object, TerminalProof>();
  private readonly mutationProofs = new WeakMap<object, MutationProof>();

  constructor(
    private readonly reader: LocalSessionReader,
    private readonly runner: TransactionRunner,
    private readonly identity: IdentityFacade,
    private readonly workspace: WorkspaceFacade,
  ) {
    super();
  }

  async verifyCookie(credential: string, signal?: AbortSignal): Promise<object> {
    const candidate = await this.reader.findByCookie(credential, signal);
    if (!candidate) throw new LocalAuthenticationUnavailableError();
    return this.createProof(candidate);
  }

  async verifyReadMutation(
    credential: string,
    presented: unknown,
    signal?: AbortSignal,
  ): Promise<object | null> {
    const candidate = await this.reader.findForReadMutation(credential, presented, signal);
    if (signal?.aborted) throw new LocalAuthenticationUnavailableError();
    return candidate === null ? null : this.createProof(candidate);
  }

  private createProof(candidate: LocalSessionEvidence): object {
    if (candidate.revokedAt !== null) throw new LocalAuthenticationUnavailableError();
    const proof = Object.freeze({});
    this.proofs.set(proof, Object.freeze({ ...candidate }));
    return proof;
  }

  resolve(proof: unknown): TrustedTenantBinding {
    const reference = this.reference(proof);
    return Object.freeze({ tenantId: reference.tenantId, actorId: reference.userId });
  }

  async revalidate(scope: TransactionScope, proof: unknown): Promise<void> {
    const reference = this.referenceInScope(scope, proof);
    const binding = this.binding(scope, reference);
    const membership = await this.identity.findMembership(scope, { userId: reference.userId });
    this.referenceInScope(scope, proof);
    const activeWorkspace = await this.workspace.requireActive(scope);
    this.referenceInScope(scope, proof);
    const current = await this.reader.findCurrent(scope, binding, reference);
    this.referenceInScope(scope, proof);
    this.binding(scope, reference);
    if (activeWorkspace.tenantId !== reference.tenantId || !current?.isUnexpired) {
      throw new LocalAuthenticationUnavailableError();
    }
    this.requireSession(reference, current.session);
    this.requireMembership(reference, membership);
    const mutation =
      typeof proof === 'object' && proof !== null ? this.mutationProofs.get(proof) : undefined;
    if (mutation) {
      await this.reader.requireCurrentCsrf(scope, binding, reference, mutation.csrfHash);
      this.referenceInScope(scope, proof);
    }
  }

  // Only the separate owning facade consumes this private evidence; it is never exported.
  async captureOriginalEvidence(
    scope: TransactionScope,
    proof: unknown,
  ): Promise<LocalSessionEvidence> {
    if (typeof proof !== 'object' || proof === null || !this.mutationProofs.has(proof))
      throw new LocalAuthenticationUnavailableError();
    await this.revalidate(scope, proof);
    return this.referenceInScope(scope, proof);
  }

  async revalidateOriginalEvidence(
    scope: TransactionScope,
    reference: LocalSessionEvidence,
  ): Promise<void> {
    const binding = this.binding(scope, reference);
    const membership = await this.identity.findMembership(scope, { userId: reference.userId });
    this.binding(scope, reference);
    const workspace = await this.workspace.requireActive(scope);
    this.binding(scope, reference);
    const current = await this.reader.findCurrent(scope, binding, reference);
    this.binding(scope, reference);
    if (workspace.tenantId !== reference.tenantId || !current?.isUnexpired)
      throw new LocalAuthenticationUnavailableError();
    this.requireSession(reference, current.session);
    this.requireMembership(reference, membership);
  }

  createMutationProof(original: object, csrfHash: Buffer): object {
    const reference = this.proofs.get(original);
    if (!reference || csrfHash.length !== 32) throw new LocalAuthenticationUnavailableError();
    const proof = Object.freeze({});
    this.mutationProofs.set(proof, {
      proof,
      reference: Object.freeze({ ...reference }),
      csrfHash: Buffer.from(csrfHash),
    });
    this.proofs.delete(original);
    return proof;
  }

  mutationProof(intent: unknown): object {
    if (typeof intent !== 'object' || intent === null)
      throw new LocalAuthenticationUnavailableError();
    const mutation = this.mutationProofs.get(intent);
    if (!mutation) throw new LocalAuthenticationUnavailableError();
    this.reference(intent);
    return mutation.proof;
  }

  finishMutationProof(intent: unknown): void {
    if (typeof intent === 'object' && intent !== null) this.mutationProofs.delete(intent);
  }

  async createTerminalProof(scope: TransactionScope, original: object): Promise<object> {
    const reference = this.proofs.get(original);
    if (!reference) throw new LocalAuthenticationUnavailableError();
    this.requireTerminalScope(scope, reference);
    await this.revalidate(scope, original);
    this.requireTerminalScope(scope, reference);
    if (this.proofs.get(original) !== reference) throw new LocalAuthenticationUnavailableError();
    const proof = Object.freeze({});
    this.terminalProofs.set(proof, { reference, scope, active: true });
    return proof;
  }
  finishTerminalProof(proof: unknown): void {
    if (typeof proof !== 'object' || proof === null) return;
    const entry = this.terminalProofs.get(proof);
    if (!entry) return;
    entry.active = false;
    this.terminalProofs.delete(proof);
  }
  private requireTerminalScope(scope: TransactionScope, reference: LocalSessionEvidence): void {
    const binding = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: reference.tenantId,
      resourceId: reference.tenantId,
      mode: 'exclusive',
    });
    if (binding.actorId !== reference.userId || binding.tenantId !== reference.tenantId) {
      throw new LocalAuthenticationUnavailableError();
    }
  }
  private referenceInScope(scope: TransactionScope, proof: unknown): LocalSessionEvidence {
    const reference = this.reference(proof);
    if (typeof proof === 'object' && proof !== null) {
      const terminal = this.terminalProofs.get(proof);
      if (terminal && terminal.scope !== scope) throw new LocalAuthenticationUnavailableError();
    }
    this.binding(scope, reference);
    this.bindMutationScope(scope, proof);
    return reference;
  }
  private bindMutationScope(scope: TransactionScope, proof: unknown): void {
    if (typeof proof !== 'object' || proof === null)
      throw new LocalAuthenticationUnavailableError();
    const mutation = this.mutationProofs.get(proof);
    if (!mutation) return;
    if (mutation.scope !== undefined && mutation.scope !== scope)
      throw new LocalAuthenticationUnavailableError();
    mutation.scope = scope;
  }
  private reference(proof: unknown): LocalSessionEvidence {
    if (typeof proof !== 'object' || proof === null)
      throw new LocalAuthenticationUnavailableError();
    const reference = this.proofs.get(proof);
    if (reference) return reference;
    const mutation = this.mutationProofs.get(proof);
    if (mutation) {
      if (mutation.scope) this.binding(mutation.scope, mutation.reference);
      return mutation.reference;
    }
    const terminal = this.terminalProofs.get(proof);
    if (!terminal?.active) throw new LocalAuthenticationUnavailableError();
    this.requireTerminalScope(terminal.scope, terminal.reference);
    return terminal.reference;
  }

  private binding(scope: TransactionScope, reference: LocalSessionEvidence): TrustedTenantBinding {
    const binding = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: reference.tenantId,
      resourceId: reference.tenantId,
      mode: 'shared',
    });
    if (binding.tenantId !== reference.tenantId || binding.actorId !== reference.userId) {
      throw new LocalAuthenticationUnavailableError();
    }
    return binding;
  }

  private requireSession(reference: LocalSessionEvidence, current: LocalSessionEvidence): void {
    if (
      current.revokedAt !== null ||
      current.sessionId !== reference.sessionId ||
      current.tenantId !== reference.tenantId ||
      current.userId !== reference.userId ||
      current.membershipId !== reference.membershipId ||
      current.credentialHash !== reference.credentialHash ||
      current.rowVersion !== reference.rowVersion ||
      current.expiresAt !== reference.expiresAt
    ) {
      throw new LocalAuthenticationUnavailableError();
    }
    this.requireRevisions(reference, current);
  }

  private requireMembership(
    reference: LocalSessionEvidence,
    membership: MembershipState | null,
  ): void {
    if (
      !membership ||
      !membership.userEnabled ||
      !membership.membershipEnabled ||
      !membership.hasUsableLocalCredential ||
      membership.tenantId !== reference.tenantId ||
      membership.userId !== reference.userId ||
      membership.membershipId !== reference.membershipId
    ) {
      throw new LocalAuthenticationUnavailableError();
    }
    this.requireRevisions(reference, membership);
  }
  private requireRevisions(
    reference: LocalSessionEvidence,
    current: Pick<
      LocalSessionEvidence,
      'credentialRevision' | 'authRevision' | 'membershipRevision'
    >,
  ): void {
    if (
      current.credentialRevision !== reference.credentialRevision ||
      current.authRevision !== reference.authRevision ||
      current.membershipRevision !== reference.membershipRevision
    ) {
      throw new LocalAuthenticationUnavailableError();
    }
  }
}

@Injectable()
export class LocalBrowserAuthentication {
  constructor(
    private readonly bootstrap: LocalAuthBootstrap,
    private readonly login: LocalPasswordLogin,
    private readonly logout: LocalPasswordLogout,
    private readonly session: LocalSessionRestore,
  ) {}
  bootstrapSession(credential: string | undefined, trustedIp: string): Promise<LocalBootstrap> {
    return this.bootstrap.restoreOrAllocate(credential, trustedIp);
  }
  async passwordLogin(
    input: LocalPasswordLoginInput,
  ): Promise<Readonly<{ credential: string; session: AuthenticatedLocalSession }>> {
    const result = await this.login.execute(input);
    const session = await this.session.execute(result.credential);
    return { credential: result.credential, session };
  }
  restore(credential: string): Promise<AuthenticatedLocalSession> {
    return this.session.execute(credential);
  }
  passwordLogout(input: Readonly<{ credential: string; csrfToken: unknown }>): Promise<void> {
    return this.logout.execute(input);
  }
}
