import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { MessageBoxUpdateMembershipRequest } from '@app/contracts';
import { AccessFacade } from '#modules/access';
import { AuditFacade } from '#modules/audit';
import {
  LocalMembershipTerminalSessionFacade,
  MembershipSelfChangeFacade,
  type IdentityUpdate,
  type IdentitySessionRevocation,
  type LocalMutationHeaders,
  type MembershipState,
} from '#modules/identity';
import { IdentityTerminalMutationWorkflow } from '#platform/database/identity-terminal-mutation';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';

export type SelfMembershipCommand = Readonly<{
  userId: string;
  input: MessageBoxUpdateMembershipRequest;
  correlationId: string;
}>;
export type MembershipMutationOutcome = Readonly<{
  member: MembershipState;
  expireSession: boolean;
}>;
export type SelfSessionRevocationCommand = IdentitySessionRevocation &
  Readonly<{ correlationId: string }>;
type TerminalCommand =
  | Readonly<{ kind: 'membership_update'; input: IdentityUpdate }>
  | Readonly<{ kind: 'sessions_revoke_all'; input: IdentitySessionRevocation }>;
interface Intent {
  readonly session: object;
  readonly command: TerminalCommand;
  readonly correlationId: string;
  phase: 'initial' | 'applying' | 'applied';
  receipt?: object;
}
export function membershipIdentityUpdate(
  command: Readonly<{ userId: string; input: MessageBoxUpdateMembershipRequest }>,
): IdentityUpdate {
  const input = command.input;
  return Object.freeze({
    userId: command.userId,
    expectedConfigVersion: BigInt(input.expectedConfigVersion),
    patch: Object.freeze({
      ...(input.name === undefined ? {} : { name: input.name }),
      ...(input.role === undefined ? {} : { role: input.role }),
      ...(input.enabled === undefined
        ? {}
        : {
            userEnabled: input.enabled,
            membershipEnabled: input.enabled,
          }),
    }),
    ...(input.password === undefined ? {} : { password: input.password }),
  });
}

@Injectable()
export class SelfMembershipWorkflow extends IdentityTerminalMutationWorkflow {
  private readonly intents = new WeakMap<object, Intent>();
  private readonly results = new WeakMap<object, MembershipMutationOutcome>();
  constructor(
    private readonly sessions: LocalMembershipTerminalSessionFacade,
    private readonly memberships: MembershipSelfChangeFacade,
    private readonly access: AccessFacade,
    private readonly audit: AuditFacade,
  ) {
    super();
  }

  async prepare(
    headers: LocalMutationHeaders,
    input: SelfMembershipCommand,
    signal?: AbortSignal,
  ): Promise<object> {
    return this.prepareCommand(
      headers,
      { kind: 'membership_update', input: membershipIdentityUpdate(input) },
      { correlationId: input.correlationId, ...(signal ? { signal } : {}) },
    );
  }
  prepareRevocation(
    headers: LocalMutationHeaders,
    input: SelfSessionRevocationCommand,
    signal?: AbortSignal,
  ): Promise<object> {
    return this.prepareCommand(
      headers,
      {
        kind: 'sessions_revoke_all',
        input: Object.freeze({
          userId: input.userId,
          expectedConfigVersion: input.expectedConfigVersion,
        }),
      },
      { correlationId: input.correlationId, ...(signal ? { signal } : {}) },
    );
  }
  private async prepareCommand(
    headers: LocalMutationHeaders,
    command: TerminalCommand,
    request: Readonly<{ correlationId: string; signal?: AbortSignal }>,
  ): Promise<object> {
    const session = await this.sessions.prepare(Object.freeze({ ...headers }), request.signal);
    const binding = this.sessions.resolve(session);
    if (binding.actorId !== command.input.userId) {
      this.sessions.finish(session);
      throw new DatabaseUnavailableError();
    }
    const intent = Object.freeze({});
    this.intents.set(intent, {
      session,
      command: Object.freeze({ ...command }),
      correlationId: request.correlationId,
      phase: 'initial',
    });
    return intent;
  }
  resolve(intent: unknown): TrustedTenantBinding {
    return this.sessions.resolve(this.require(intent).session);
  }
  sessionDigest(intent: unknown): string {
    return this.sessions.sessionDigest(this.require(intent).session);
  }
  revalidate(scope: TransactionScope, intent: unknown): Promise<void> {
    const state = this.require(intent);
    if (state.phase === 'initial') return this.sessions.revalidateBefore(scope, state.session);
    if (state.phase !== 'applied' || !state.receipt) throw new DatabaseUnavailableError();
    return this.sessions.revalidateAfter(scope, state.session, state.receipt);
  }
  async execute(scope: TransactionScope, intent: unknown): Promise<void> {
    const state = this.require(intent);
    if (state.phase !== 'initial') throw new DatabaseUnavailableError();
    state.phase = 'applying';
    const binding = this.sessions.resolve(state.session);
    await this.authorize(scope, intent, state);
    const changed = await this.applyCommand(scope, state.command);
    this.attachReceipt(intent, state, changed.receipt);
    const audited = await this.audit.execute(scope, binding, {
      schemaVersion: 1,
      id: randomUUID(),
      tenantId: binding.tenantId,
      actorId: binding.actorId,
      entityId: changed.member.userId,
      correlationId: state.correlationId,
      occurredAt: new Date().toISOString(),
      action: 'admin.change',
      level: 'info',
      outcome: 'staged',
      reason: 'none',
    });
    if (audited !== 'staged' && audited !== 'duplicate_staged')
      throw new DatabaseUnavailableError();
    this.require(intent);
    await this.sessions.applyPoststate(scope, state.session, changed.receipt);
    this.require(intent);
    const poststate = await this.memberships.requireTerminalContext(scope, changed.receipt);
    this.require(intent);
    state.phase = 'applied';
    if (typeof intent !== 'object' || intent === null) throw new DatabaseUnavailableError();
    this.results.set(
      intent,
      Object.freeze({
        member: Object.freeze({ ...changed.member }),
        expireSession: poststate.authorityChanged,
      }),
    );
  }
  private applyCommand(
    scope: TransactionScope,
    command: TerminalCommand,
  ): Promise<Readonly<{ member: MembershipState; receipt: object }>> {
    switch (command.kind) {
      case 'membership_update':
        return this.memberships.apply(scope, command.input);
      case 'sessions_revoke_all':
        return this.memberships.applyRevocation(scope, command.input);
    }
  }
  private async authorize(scope: TransactionScope, intent: unknown, state: Intent): Promise<void> {
    const proof = this.sessions.originalProof(scope, state.session);
    const context = await this.access.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
    this.require(intent);
    if (state.command.kind === 'sessions_revoke_all') {
      if (this.sessions.resolve(state.session).actorId !== state.command.input.userId)
        throw new DatabaseUnavailableError();
      return;
    }
    const permission = await this.access.authorizeAdministration(scope, context, {
      operation: 'membership_update',
      targetUserIds: [state.command.input.userId],
    });
    this.require(intent);
    const checked = await this.access.revalidateAdministration(scope, permission);
    this.require(intent);
    const binding = this.sessions.resolve(state.session);
    if (
      checked.tenantId !== binding.tenantId ||
      checked.actorUserId !== binding.actorId ||
      checked.operation !== 'membership_update' ||
      checked.targets.length !== 1 ||
      checked.targets[0]?.userId !== binding.actorId
    )
      throw new DatabaseUnavailableError();
  }
  private attachReceipt(intent: unknown, state: Intent, receipt: object): void {
    if (typeof intent !== 'object' || intent === null || this.intents.get(intent) !== state) {
      this.memberships.finish(receipt);
      throw new DatabaseUnavailableError();
    }
    state.receipt = receipt;
  }
  finish(intent: unknown): void {
    if (typeof intent !== 'object' || intent === null) return;
    const state = this.intents.get(intent);
    if (!state) return;
    this.intents.delete(intent);
    try {
      this.sessions.finish(state.session);
    } finally {
      this.memberships.finish(state.receipt);
    }
  }
  takeResult(intent: object): MembershipMutationOutcome {
    const result = this.results.get(intent);
    if (!result || this.intents.has(intent)) throw new DatabaseUnavailableError();
    this.results.delete(intent);
    return result;
  }
  release(intent: object): void {
    this.finish(intent);
    this.results.delete(intent);
  }
  private require(intent: unknown): Intent {
    const state =
      typeof intent === 'object' && intent !== null ? this.intents.get(intent) : undefined;
    if (!state) throw new DatabaseUnavailableError();
    return state;
  }
}
