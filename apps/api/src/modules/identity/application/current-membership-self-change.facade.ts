import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { MembershipDeniedError, type MembershipState } from '../domain/memberships.js';
import {
  MembershipSelfChangeFacade,
  type MembershipSelfChangeTerminalContext,
} from './membership-self-change.facade.js';
import {
  IdentityFacade,
  type IdentityUpdate,
  type IdentitySessionRevocation,
} from './memberships.js';

const membershipFields = [
  'tenantId',
  'userId',
  'membershipId',
  'email',
  'name',
  'role',
  'userEnabled',
  'membershipEnabled',
  'hasOwnerGrant',
  'hasUsableLocalCredential',
  'configVersion',
  'membershipRevision',
  'credentialRevision',
  'authRevision',
] as const;
const authorityFields = [
  'role',
  'userEnabled',
  'membershipEnabled',
  'hasOwnerGrant',
  'hasUsableLocalCredential',
  'membershipRevision',
  'credentialRevision',
  'authRevision',
] as const;
interface ReceiptState {
  readonly scope: TransactionScope;
  readonly poststate: MembershipState;
  readonly context: MembershipSelfChangeTerminalContext;
  active: boolean;
}

@Injectable()
export class CurrentMembershipSelfChange extends MembershipSelfChangeFacade {
  private readonly receipts = new WeakMap<object, ReceiptState>();
  constructor(
    private readonly runner: TransactionRunner,
    private readonly identity: IdentityFacade,
  ) {
    super();
  }

  async apply(
    scope: TransactionScope,
    input: IdentityUpdate,
  ): Promise<Readonly<{ member: MembershipState; receipt: object }>> {
    const command = Object.freeze({ ...input, patch: Object.freeze({ ...input.patch }) });
    const binding = this.binding(scope);
    if (command.userId !== binding.actorId) throw new MembershipDeniedError();
    const before = await this.identity.findMembership(scope, { userId: binding.actorId });
    this.binding(scope);
    if (before?.tenantId !== binding.tenantId || before.userId !== binding.actorId)
      throw new MembershipDeniedError();
    const previous = Object.freeze({ ...before });
    const changed = await this.identity.updateMembership(scope, command);
    this.binding(scope);
    const expected = Object.freeze({ ...changed });
    if (
      expected.tenantId !== binding.tenantId ||
      expected.userId !== binding.actorId ||
      expected.membershipId !== previous.membershipId
    )
      throw new MembershipDeniedError();
    const current = await this.identity.findMembership(scope, { userId: binding.actorId });
    this.binding(scope);
    if (!this.matches(current, expected)) throw new MembershipDeniedError();
    return this.record(scope, previous, expected, binding);
  }

  async applyRevocation(
    scope: TransactionScope,
    input: IdentitySessionRevocation,
  ): Promise<Readonly<{ member: MembershipState; receipt: object }>> {
    const command = Object.freeze({ ...input });
    const binding = this.binding(scope);
    if (command.userId !== binding.actorId) throw new MembershipDeniedError();
    const before = await this.identity.findMembership(scope, { userId: binding.actorId });
    this.binding(scope);
    if (before?.tenantId !== binding.tenantId || before.userId !== binding.actorId)
      throw new MembershipDeniedError();
    const previous = Object.freeze({ ...before });
    const changed = await this.identity.revokeSessions(scope, command);
    this.binding(scope);
    const expected = Object.freeze({ ...changed });
    if (
      expected.tenantId !== binding.tenantId ||
      expected.userId !== binding.actorId ||
      expected.membershipId !== previous.membershipId
    )
      throw new MembershipDeniedError();
    const current = await this.identity.findMembership(scope, { userId: binding.actorId });
    this.binding(scope);
    if (!this.matches(current, expected)) throw new MembershipDeniedError();
    return this.record(scope, previous, expected, binding);
  }

  private record(
    scope: TransactionScope,
    before: MembershipState,
    member: MembershipState,
    binding: TrustedTenantBinding,
  ): Readonly<{ member: MembershipState; receipt: object }> {
    const receipt = Object.freeze({});
    const context = Object.freeze({
      tenantId: binding.tenantId,
      userId: binding.actorId,
      membershipId: member.membershipId,
      authorityChanged: authorityFields.some((field) => before[field] !== member[field]),
    });
    this.receipts.set(receipt, { scope, poststate: member, context, active: true });
    return Object.freeze({ member: Object.freeze({ ...member }), receipt });
  }

  async requireTerminalContext(
    scope: TransactionScope,
    receipt: unknown,
  ): Promise<MembershipSelfChangeTerminalContext> {
    const state = this.requireReceipt(scope, receipt);
    const current = await this.identity.findMembership(scope, { userId: state.context.userId });
    if (this.requireReceipt(scope, receipt) !== state || !this.matches(current, state.poststate))
      throw new MembershipDeniedError();
    return state.context;
  }

  finish(receipt: unknown): void {
    if (typeof receipt !== 'object' || receipt === null) return;
    const state = this.receipts.get(receipt);
    if (!state) return;
    state.active = false;
    this.receipts.delete(receipt);
  }

  private requireReceipt(scope: TransactionScope, receipt: unknown): ReceiptState {
    const binding = this.binding(scope);
    if (typeof receipt !== 'object' || receipt === null) throw new MembershipDeniedError();
    const state = this.receipts.get(receipt);
    if (
      !state?.active ||
      state.scope !== scope ||
      state.context.tenantId !== binding.tenantId ||
      state.context.userId !== binding.actorId
    )
      throw new MembershipDeniedError();
    return state;
  }

  private matches(member: MembershipState | null, expected: MembershipState): boolean {
    return member !== null && membershipFields.every((field) => member[field] === expected[field]);
  }

  private binding(scope: TransactionScope): TrustedTenantBinding {
    return this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'exclusive',
    });
  }
}
