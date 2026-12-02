import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { WorkspaceFacade, type ActiveWorkspace } from '#modules/workspaces';
import { CurrentLocalAuthentication } from '../application/local-auth.facade.js';
import type { MembershipSelfChangeTerminalContext } from '../application/membership-self-change.facade.js';
import {
  LocalAuthenticationUnavailableError,
  type LocalSessionEvidence,
} from '../domain/local-auth.js';
import { hashLocalCsrf } from './local-auth-csrf.js';
import { DrizzleLocalAuthRepository } from './persistence/drizzle-local-auth.repository.js';

type Phase = 'prepared' | 'before' | 'ready' | 'transition' | 'applied' | 'checking' | 'finished';
interface Evidence {
  readonly intent: object;
  readonly binding: TrustedTenantBinding;
  readonly reference: LocalSessionEvidence;
  readonly original: object;
  readonly csrfHash: Buffer;
  phase: Phase;
  scope?: TransactionScope;
  proof?: object;
  workspace?: ActiveWorkspace;
  receipt?: unknown;
  changed: boolean;
  revokedAt: string | null;
}

@Injectable()
export class LocalMembershipTerminalEvidence {
  private readonly intents = new WeakMap<object, Evidence>();
  constructor(
    private readonly authentication: CurrentLocalAuthentication,
    private readonly runner: TransactionRunner,
    private readonly reader: DrizzleLocalAuthRepository,
    private readonly workspace: WorkspaceFacade,
  ) {}
  async prepare(original: object, credential: string, signal?: AbortSignal): Promise<object> {
    const binding = Object.freeze({ ...this.authentication.resolve(original) });
    const csrfHash = hashLocalCsrf(this.reader.csrfToken(credential));
    const reference = await this.reader.findByCookie(credential, signal);
    if (
      signal?.aborted ||
      reference?.revokedAt !== null ||
      reference.tenantId !== binding.tenantId ||
      reference.userId !== binding.actorId
    )
      throw new LocalAuthenticationUnavailableError();
    const current = this.authentication.resolve(original);
    if (current.tenantId !== binding.tenantId || current.actorId !== binding.actorId) {
      throw new LocalAuthenticationUnavailableError();
    }
    const intent = Object.freeze({});
    this.intents.set(intent, {
      intent,
      binding,
      reference: Object.freeze({ ...reference }),
      original,
      csrfHash,
      phase: 'prepared',
      changed: false,
      revokedAt: null,
    });
    return intent;
  }
  resolve(intent: unknown): TrustedTenantBinding {
    return this.state(intent).binding;
  }
  sessionDigest(intent: unknown): string {
    return this.state(intent).reference.credentialHash;
  }
  async before(scope: TransactionScope, intent: unknown): Promise<void> {
    const state = this.state(intent);
    if (state.phase !== 'prepared') throw new LocalAuthenticationUnavailableError();
    state.scope = scope;
    this.assert(state, scope);
    state.phase = 'before';
    await this.authentication.revalidate(scope, state.original);
    this.assert(state, scope);
    await this.checkSession(scope, state);
    this.assert(state, scope);
    await this.checkWorkspace(scope, state);
    this.assert(state, scope);
    const proof = await this.authentication.createTerminalProof(scope, state.original);
    try {
      this.assert(state, scope);
    } catch (error) {
      this.authentication.finishTerminalProof(proof);
      throw error;
    }
    state.proof = proof;
    state.phase = 'ready';
  }
  originalProof(scope: TransactionScope, intent: unknown): object {
    const state = this.state(intent);
    this.assert(state, scope);
    if (state.phase !== 'ready' || !state.proof) throw new LocalAuthenticationUnavailableError();
    return state.proof;
  }
  begin(scope: TransactionScope, intent: unknown, receipt: unknown): void {
    const state = this.state(intent);
    this.assert(state, scope);
    if (state.phase !== 'ready' || typeof receipt !== 'object' || receipt === null) {
      throw new LocalAuthenticationUnavailableError();
    }
    state.phase = 'transition';
    state.receipt = receipt;
    this.authentication.finishTerminalProof(state.proof);
    delete state.proof;
  }
  requireTransition(scope: TransactionScope, intent: unknown, receipt: unknown): void {
    this.requirePhase(scope, intent, receipt, 'transition');
  }
  async apply(
    scope: TransactionScope,
    intent: unknown,
    context: MembershipSelfChangeTerminalContext,
  ): Promise<void> {
    const state = this.requirePhase(scope, intent, this.state(intent).receipt, 'transition');
    this.requireContext(state, context);
    state.changed = context.authorityChanged;
    if (state.changed) {
      await this.reader.revokePredecessor(scope, {
        binding: state.binding,
        credentialHash: state.reference.credentialHash,
      });
      this.assert(state, scope);
    }
    await this.checkSession(scope, state, true);
    this.assert(state, scope);
    await this.checkWorkspace(scope, state);
    this.assert(state, scope);
  }
  complete(
    scope: TransactionScope,
    intent: unknown,
    receipt: unknown,
    context: MembershipSelfChangeTerminalContext,
  ): void {
    const state = this.requirePhase(scope, intent, receipt, 'transition');
    this.requireContext(state, context);
    if (context.authorityChanged !== state.changed) throw new LocalAuthenticationUnavailableError();
    state.phase = 'applied';
  }
  beginAfter(scope: TransactionScope, intent: unknown, receipt: unknown): void {
    const state = this.requirePhase(scope, intent, receipt, 'applied');
    state.phase = 'checking';
  }
  requireChecking(scope: TransactionScope, intent: unknown, receipt: unknown): void {
    this.requirePhase(scope, intent, receipt, 'checking');
  }
  async after(
    scope: TransactionScope,
    intent: unknown,
    context: MembershipSelfChangeTerminalContext,
  ): Promise<void> {
    const state = this.requirePhase(scope, intent, this.state(intent).receipt, 'checking');
    this.requireContext(state, context);
    if (context.authorityChanged !== state.changed) throw new LocalAuthenticationUnavailableError();
    await this.checkWorkspace(scope, state);
    this.assert(state, scope);
  }
  async finalSession(scope: TransactionScope, intent: unknown): Promise<void> {
    const state = this.requirePhase(scope, intent, this.state(intent).receipt, 'checking');
    await this.checkSession(scope, state);
    this.assert(state, scope);
  }
  completeAfter(
    scope: TransactionScope,
    intent: unknown,
    receipt: unknown,
    context: MembershipSelfChangeTerminalContext,
  ): void {
    const state = this.requirePhase(scope, intent, receipt, 'checking');
    this.requireContext(state, context);
    if (context.authorityChanged !== state.changed) throw new LocalAuthenticationUnavailableError();
    state.phase = 'applied';
  }
  finish(intent: unknown): void {
    if (typeof intent !== 'object' || intent === null) return;
    const state = this.intents.get(intent);
    if (!state) return;
    state.phase = 'finished';
    this.intents.delete(intent);
    this.authentication.finishTerminalProof(state.proof);
    delete state.proof;
    delete state.receipt;
  }
  private state(intent: unknown): Evidence {
    if (typeof intent !== 'object' || intent === null)
      throw new LocalAuthenticationUnavailableError();
    const state = this.intents.get(intent);
    if (!state || state.phase === 'finished') throw new LocalAuthenticationUnavailableError();
    if (state.scope) this.assert(state, state.scope);
    return state;
  }
  private assert(state: Evidence, scope: TransactionScope): void {
    if (
      this.intents.get(state.intent) !== state ||
      state.phase === 'finished' ||
      state.scope !== scope
    ) {
      throw new LocalAuthenticationUnavailableError();
    }
    const binding = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: state.binding.tenantId,
      resourceId: state.binding.tenantId,
      mode: 'exclusive',
    });
    if (binding.tenantId !== state.binding.tenantId || binding.actorId !== state.binding.actorId) {
      throw new LocalAuthenticationUnavailableError();
    }
  }
  private requirePhase(
    scope: TransactionScope,
    intent: unknown,
    receipt: unknown,
    phase: Phase,
  ): Evidence {
    const state = this.state(intent);
    this.assert(state, scope);
    if (state.phase !== phase || state.receipt !== receipt)
      throw new LocalAuthenticationUnavailableError();
    return state;
  }
  private requireContext(state: Evidence, context: MembershipSelfChangeTerminalContext): void {
    if (
      context.tenantId !== state.binding.tenantId ||
      context.userId !== state.binding.actorId ||
      context.membershipId !== state.reference.membershipId ||
      typeof context.authorityChanged !== 'boolean'
    )
      throw new LocalAuthenticationUnavailableError();
  }
  private async checkWorkspace(scope: TransactionScope, state: Evidence): Promise<void> {
    const current = await this.workspace.requireActive(scope);
    this.assert(state, scope);
    const previous = state.workspace;
    if (
      current.tenantId !== state.binding.tenantId ||
      (previous &&
        (previous.namespaceId !== current.namespaceId ||
          previous.lifecycleRevision !== current.lifecycleRevision))
    )
      throw new LocalAuthenticationUnavailableError();
    if (!previous) state.workspace = Object.freeze({ ...current });
  }
  private requireVersion(state: Evidence, row: LocalSessionEvidence, capture: boolean): void {
    const expected = state.reference.rowVersion + (state.changed ? 1n : 0n);
    const revoked = state.changed ? row.revokedAt !== null : row.revokedAt === null;
    if (
      row.rowVersion !== expected ||
      !revoked ||
      (!capture && row.revokedAt !== state.revokedAt)
    ) {
      throw new LocalAuthenticationUnavailableError();
    }
  }
  private async checkSession(
    scope: TransactionScope,
    state: Evidence,
    capture = false,
  ): Promise<void> {
    const current = await this.reader.findCurrent(scope, state.binding, state.reference);
    this.assert(state, scope);
    if (!current?.isUnexpired) throw new LocalAuthenticationUnavailableError();
    const row = current.session,
      reference = state.reference;
    const sameIdentity = [
      row.sessionId === reference.sessionId,
      row.tenantId === reference.tenantId,
      row.userId === reference.userId,
      row.membershipId === reference.membershipId,
      row.credentialHash === reference.credentialHash,
      row.expiresAt === reference.expiresAt,
      row.credentialRevision === reference.credentialRevision,
      row.authRevision === reference.authRevision,
      row.membershipRevision === reference.membershipRevision,
    ];
    if (sameIdentity.includes(false)) throw new LocalAuthenticationUnavailableError();
    this.requireVersion(state, row, capture);
    await this.reader.requireCurrentCsrf(scope, state.binding, reference, state.csrfHash);
    this.assert(state, scope);
    if (capture) state.revokedAt = row.revokedAt;
  }
}
