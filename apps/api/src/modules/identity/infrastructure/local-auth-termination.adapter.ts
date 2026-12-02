import { Injectable, type OnModuleInit } from '@nestjs/common';
import { WorkspaceFacade } from '#modules/workspaces';
import {
  LocalSessionTerminationPort,
  LocalSessionTerminationRegistration,
  LocalSessionTerminationWorkflow,
} from '#platform/database/local-session-termination';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import {
  LocalAuthenticationUnavailableError,
  type LocalSessionEvidence,
} from '../domain/local-auth.js';
import { IdentityFacade } from '../application/memberships.js';
import { LocalPasswordLogout } from '../application/local-password-logout.js';
import { DrizzleLocalAuthRepository } from './persistence/drizzle-local-auth.repository.js';

interface TerminationState {
  readonly binding: TrustedTenantBinding;
  readonly reference: LocalSessionEvidence;
  expectedVersion: bigint;
  terminated: boolean;
}
@Injectable()
export class LocalAuthTerminationWorkflow
  extends LocalSessionTerminationWorkflow
  implements OnModuleInit
{
  private readonly intents = new WeakMap<object, TerminationState>();
  constructor(
    private readonly reader: DrizzleLocalAuthRepository,
    private readonly identity: IdentityFacade,
    private readonly workspace: WorkspaceFacade,
    private readonly registration: LocalSessionTerminationRegistration,
  ) {
    super();
  }
  onModuleInit(): void {
    this.registration.registerLocalSessionTermination(this);
  }
  async prepare(
    input: Readonly<{ credential: string; csrfToken: unknown }>,
    signal?: AbortSignal,
  ): Promise<object> {
    await this.reader.require(input.credential, input.csrfToken, signal);
    const reference = await this.reader.findByCookie(input.credential, signal);
    if (!reference) throw new LocalAuthenticationUnavailableError();
    const intent = Object.freeze({});
    this.intents.set(intent, {
      binding: { tenantId: reference.tenantId, actorId: reference.userId },
      reference,
      expectedVersion: reference.rowVersion,
      terminated: reference.revokedAt !== null,
    });
    return intent;
  }
  resolve(intent: unknown): TrustedTenantBinding {
    return this.state(intent).binding;
  }
  sessionDigest(intent: unknown): string {
    return this.state(intent).reference.credentialHash;
  }
  async revalidate(scope: TransactionScope, intent: unknown): Promise<void> {
    const state = this.state(intent);
    await this.requireMembership(scope, state);
    await this.workspace.requireActive(scope);
    const current = await this.reader.findCurrent(scope, state.binding, state.reference);
    if (!current?.isUnexpired) throw new LocalAuthenticationUnavailableError();
    this.requireSession(current.session, state);
  }
  private async requireMembership(scope: TransactionScope, state: TerminationState): Promise<void> {
    const member = await this.identity.findMembership(scope, { userId: state.binding.actorId });
    if (
      !member ||
      !member.userEnabled ||
      !member.membershipEnabled ||
      !member.hasUsableLocalCredential ||
      member.membershipId !== state.reference.membershipId ||
      member.credentialRevision !== state.reference.credentialRevision ||
      member.authRevision !== state.reference.authRevision ||
      member.membershipRevision !== state.reference.membershipRevision
    )
      throw new LocalAuthenticationUnavailableError();
  }
  private requireSession(current: LocalSessionEvidence, state: TerminationState): void {
    if (
      current.rowVersion !== state.expectedVersion ||
      (current.revokedAt !== null) !== state.terminated ||
      current.expiresAt !== state.reference.expiresAt ||
      current.sessionId !== state.reference.sessionId ||
      current.userId !== state.reference.userId ||
      current.membershipId !== state.reference.membershipId
    )
      throw new LocalAuthenticationUnavailableError();
    this.requireRevisions(current, state.reference);
  }
  private requireRevisions(current: LocalSessionEvidence, reference: LocalSessionEvidence): void {
    if (
      current.credentialRevision !== reference.credentialRevision ||
      current.authRevision !== reference.authRevision ||
      current.membershipRevision !== reference.membershipRevision
    )
      throw new LocalAuthenticationUnavailableError();
  }
  async terminate(scope: TransactionScope, intent: unknown): Promise<void> {
    const state = this.state(intent);
    if (state.terminated) return;
    await this.reader.revokePredecessor(scope, {
      binding: state.binding,
      credentialHash: state.reference.credentialHash,
    });
    state.expectedVersion += 1n;
    state.terminated = true;
  }
  finish(intent: object): void {
    this.intents.delete(intent);
  }
  private state(intent: unknown): TerminationState {
    if (typeof intent !== 'object' || intent === null)
      throw new LocalAuthenticationUnavailableError();
    const state = this.intents.get(intent);
    if (!state) throw new LocalAuthenticationUnavailableError();
    return state;
  }
}
@Injectable()
export class PersistentLocalPasswordLogout extends LocalPasswordLogout {
  constructor(
    private readonly workflow: LocalAuthTerminationWorkflow,
    private readonly port: LocalSessionTerminationPort,
  ) {
    super();
  }
  async execute(
    input: Readonly<{ credential: string; csrfToken: unknown }>,
    signal?: AbortSignal,
  ): Promise<void> {
    const intent = await this.workflow.prepare(input, signal);
    try {
      await this.port.terminate(intent, signal);
    } finally {
      this.workflow.finish(intent);
    }
  }
}
