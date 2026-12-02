import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import {
  MembershipDeniedError,
  type MembershipState,
  type MembershipRole,
} from '../domain/memberships.js';
import { isMembershipCreationEmail } from '../domain/membership-email.js';
import { IdentityFacade } from './memberships.js';
import { PasswordCodec } from './password-codec.js';
import { DomainError } from '#shared/domain/domain-error';

export type MembershipCreationInput = Readonly<{
  email: string;
  name: string;
  role: MembershipRole;
  password: string;
}>;
export type CreatedMembership = Readonly<{
  membership: MembershipState;
  newMembershipProof: object;
}>;
export class MembershipInputError extends DomainError {
  readonly code = 'INVALID_MEMBERSHIP';
  readonly kind = 'validation';
  constructor() {
    super('Membership input is invalid.');
  }
}
export abstract class IdentityMembershipCreationFacade {
  abstract createMembership(
    scope: TransactionScope,
    input: MembershipCreationInput,
  ): Promise<CreatedMembership>;
  abstract revalidateNewMembership(
    scope: TransactionScope,
    proof: unknown,
  ): Promise<MembershipState>;
}
export abstract class MembershipCreationWriter {
  abstract create(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    input: Readonly<{ membership: MembershipState; encodedCredential: string }>,
  ): Promise<void>;
}
@Injectable()
export class CurrentMembershipCreation extends IdentityMembershipCreationFacade {
  private readonly proofs = new WeakMap<
    object,
    Readonly<{ scope: TransactionScope; actorId: string; membership: MembershipState }>
  >();
  constructor(
    private readonly runner: TransactionRunner,
    private readonly identity: IdentityFacade,
    private readonly codec: PasswordCodec,
    private readonly writer: MembershipCreationWriter,
  ) {
    super();
  }
  async createMembership(
    scope: TransactionScope,
    input: MembershipCreationInput,
  ): Promise<CreatedMembership> {
    const command = Object.freeze({ ...input });
    const binding = this.binding(scope);
    const actor = await this.identity.findMembership(scope, { userId: binding.actorId });
    if (!actor || !actor.userEnabled || !actor.membershipEnabled || actor.role !== 'tenant_admin')
      throw new MembershipDeniedError();
    if (
      !isMembershipCreationEmail(command.email) ||
      !['manager', 'supervisor', 'tenant_admin'].includes(command.role)
    )
      throw new MembershipInputError();
    const encodedCredential = await this.codec.hash(command.password);
    this.binding(scope);
    const membership: MembershipState = Object.freeze({
      tenantId: binding.tenantId,
      userId: randomUUID(),
      membershipId: randomUUID(),
      email: command.email,
      name: command.name,
      role: command.role,
      userEnabled: true,
      membershipEnabled: true,
      hasOwnerGrant: false,
      hasUsableLocalCredential: true,
      configVersion: 1n,
      membershipRevision: 1n,
      credentialRevision: 1n,
      authRevision: 1n,
    });
    await this.writer.create(scope, binding, { membership, encodedCredential });
    this.binding(scope);
    const newMembershipProof = Object.freeze({});
    this.proofs.set(
      newMembershipProof,
      Object.freeze({ scope, actorId: binding.actorId, membership }),
    );
    return Object.freeze({ membership, newMembershipProof });
  }
  async revalidateNewMembership(scope: TransactionScope, proof: unknown): Promise<MembershipState> {
    const binding = this.binding(scope);
    if (typeof proof !== 'object' || proof === null) throw new MembershipDeniedError();
    const reference = this.proofs.get(proof);
    if (reference?.scope !== scope || reference.actorId !== binding.actorId)
      throw new MembershipDeniedError();
    const member = await this.identity.findMembership(scope, {
      userId: reference.membership.userId,
    });
    this.binding(scope);
    if (
      member?.tenantId !== binding.tenantId ||
      member.membershipId !== reference.membership.membershipId
    )
      throw new MembershipDeniedError();
    requireInitialMember(member);
    return member;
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

function requireInitialMember(member: MembershipState): void {
  const enabled = member.userEnabled && member.membershipEnabled && member.hasUsableLocalCredential;
  const revisions = [
    member.configVersion,
    member.membershipRevision,
    member.credentialRevision,
    member.authRevision,
  ];
  if (!enabled || member.hasOwnerGrant || !revisions.every((revision) => revision === 1n))
    throw new MembershipDeniedError();
}
