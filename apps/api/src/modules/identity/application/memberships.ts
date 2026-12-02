import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import {
  MembershipDeniedError,
  type MembershipState,
  type MembershipPatch,
} from '../domain/memberships.js';
import { MembershipRepository } from '../domain/memberships.repository.js';
import { PasswordCodec } from './password-codec.js';

export type IdentityUpdate = Readonly<{
  userId: string;
  expectedConfigVersion: bigint;
  patch: Omit<MembershipPatch, 'credentialChanged'>;
  password?: string | null;
}>;
export type IdentitySessionRevocation = Readonly<{
  userId: string;
  expectedConfigVersion: bigint;
}>;
export abstract class IdentityFacade {
  abstract revokeSessions(
    scope: TransactionScope,
    input: IdentitySessionRevocation,
  ): Promise<MembershipState>;

  abstract findMemberships(
    scope: TransactionScope,
    input: Readonly<{ userIds: readonly string[] }>,
  ): Promise<readonly MembershipState[]>;
  abstract findMembership(
    scope: TransactionScope,
    input: Readonly<{ userId: string }>,
  ): Promise<MembershipState | null>;
  abstract updateMembership(
    scope: TransactionScope,
    input: IdentityUpdate,
  ): Promise<MembershipState>;
}
export abstract class MembershipRepositoryFactory {
  abstract bind(scope: TransactionScope, binding: TrustedTenantBinding): MembershipRepository;
}

export type CredentialLookupRecord = Readonly<{
  tenantId: string;
  userId: string;
  membershipId: string;
  userEnabled: boolean;
  membershipEnabled: boolean;
  credentialRevision: bigint;
  authRevision: bigint;
  membershipRevision: bigint;
  encodedHash: string;
}>;
export abstract class CredentialCandidateLookup {
  abstract lookup(
    input: Readonly<{ candidateTenantId: string; email: string }>,
    signal?: AbortSignal,
  ): Promise<CredentialLookupRecord | null>;
}

@Injectable()
export class CurrentIdentityFacade extends IdentityFacade {
  private readonly credentialProofs = new WeakMap<
    object,
    Omit<CredentialLookupRecord, 'encodedHash'>
  >();
  constructor(
    private readonly runner: TransactionRunner,
    private readonly factory: MembershipRepositoryFactory,
    private readonly codec: PasswordCodec,
    private readonly credentialLookup: CredentialCandidateLookup,
  ) {
    super();
  }

  async verifyLocalCredential(
    input: Readonly<{ candidateTenantId: string; email: string; password: string }>,
    signal?: AbortSignal,
  ): Promise<object> {
    const command = { ...input };
    const candidate = await this.credentialLookup.lookup(
      {
        candidateTenantId: command.candidateTenantId,
        email: command.email,
      },
      signal,
    );
    if (!candidate || !candidate.userEnabled || !candidate.membershipEnabled)
      throw new MembershipDeniedError();
    const result = await this.codec.verify(command.password, candidate.encodedHash, signal);
    if (result !== 'matched' || signal?.aborted) throw new MembershipDeniedError();
    const reference = {
      tenantId: candidate.tenantId,
      userId: candidate.userId,
      membershipId: candidate.membershipId,
      userEnabled: candidate.userEnabled,
      membershipEnabled: candidate.membershipEnabled,
      credentialRevision: candidate.credentialRevision,
      authRevision: candidate.authRevision,
      membershipRevision: candidate.membershipRevision,
    };
    const proof = Object.freeze({});
    this.credentialProofs.set(proof, Object.freeze(reference));
    return proof;
  }

  resolveCredential(proof: unknown): Readonly<{ tenantId: string; userId: string }> {
    const reference = this.credentialReference(proof);
    return Object.freeze({ tenantId: reference.tenantId, userId: reference.userId });
  }

  async revalidateCredential(scope: TransactionScope, proof: unknown): Promise<void> {
    const reference = this.credentialReference(proof);
    const binding = this.binding(scope, 'shared');
    if (binding.tenantId !== reference.tenantId || binding.actorId !== reference.userId)
      throw new MembershipDeniedError();
    const member = await this.findMembership(scope, { userId: reference.userId });
    this.credentialReference(proof);
    if (
      !member ||
      !member.userEnabled ||
      !member.membershipEnabled ||
      !member.hasUsableLocalCredential
    )
      throw new MembershipDeniedError();
    this.requireCredentialRevisions(member, reference);
  }

  private requireCredentialRevisions(
    member: MembershipState,
    reference: Omit<CredentialLookupRecord, 'encodedHash'>,
  ): void {
    if (
      member.membershipId !== reference.membershipId ||
      member.credentialRevision !== reference.credentialRevision ||
      member.authRevision !== reference.authRevision ||
      member.membershipRevision !== reference.membershipRevision
    )
      throw new MembershipDeniedError();
  }

  consumeCredential(proof: unknown): void {
    this.credentialReference(proof);
    if (typeof proof !== 'object' || proof === null) throw new MembershipDeniedError();
    this.credentialProofs.delete(proof);
  }

  private credentialReference(proof: unknown): Omit<CredentialLookupRecord, 'encodedHash'> {
    if (typeof proof !== 'object' || proof === null) throw new MembershipDeniedError();
    const reference = this.credentialProofs.get(proof);
    if (!reference) throw new MembershipDeniedError();
    return reference;
  }

  async findMemberships(
    scope: TransactionScope,
    input: Readonly<{ userIds: readonly string[] }>,
  ): Promise<readonly MembershipState[]> {
    const userIds = [...input.userIds];
    if (
      userIds.some((userId) => userId.length === 0) ||
      userIds.length < 1 ||
      userIds.length > 100 ||
      new Set(userIds).size !== userIds.length
    )
      throw new MembershipDeniedError();
    const binding = this.binding(scope, 'shared');
    const members = await this.factory.bind(scope, binding).findMany(userIds);
    this.binding(scope, 'shared');
    const byId = new Map(members.map((member) => [member.snapshot().userId, member.snapshot()]));
    return userIds.map((userId) => {
      const member = byId.get(userId);
      if (!member) throw new MembershipDeniedError();
      return member;
    });
  }

  async findMembership(
    scope: TransactionScope,
    input: Readonly<{ userId: string }>,
  ): Promise<MembershipState | null> {
    const binding = this.binding(scope, 'shared');
    const member = await this.factory.bind(scope, binding).find(input.userId);
    this.binding(scope, 'shared');
    return member?.snapshot() ?? null;
  }

  async updateMembership(scope: TransactionScope, input: IdentityUpdate): Promise<MembershipState> {
    const command = {
      userId: input.userId,
      expectedConfigVersion: input.expectedConfigVersion,
      patch: { ...input.patch },
      password: input.password,
    };
    const binding = this.binding(scope, 'exclusive');
    const repository = this.factory.bind(scope, binding);
    const actor = await repository.find(binding.actorId);
    const member = await repository.find(command.userId);
    if (!actor || !member) throw new MembershipDeniedError();
    const credentialChanged = command.password !== undefined && command.password !== null;
    const updated = member.update({
      actor: actor.snapshot(),
      expectedConfigVersion: command.expectedConfigVersion,
      patch: { ...command.patch, credentialChanged },
      otherEligibleOwners: await repository.countOtherEligibleOwners(command.userId),
    });
    const encodedCredential =
      command.password === null || command.password === undefined
        ? undefined
        : await this.codec.hash(command.password);
    this.binding(scope, 'exclusive');
    await repository.save(updated, {
      expectedConfigVersion: command.expectedConfigVersion,
      actorUserId: binding.actorId,
      eventId: randomUUID(),
      ...(encodedCredential === undefined ? {} : { encodedCredential }),
    });
    this.binding(scope, 'exclusive');
    return updated.snapshot();
  }

  async revokeSessions(
    scope: TransactionScope,
    input: IdentitySessionRevocation,
  ): Promise<MembershipState> {
    const command = Object.freeze({ ...input });
    const binding = this.binding(scope, 'exclusive');
    const repository = this.factory.bind(scope, binding);
    const actor = await repository.find(binding.actorId);
    const target = await repository.find(command.userId);
    this.binding(scope, 'exclusive');
    if (!actor || !target) throw new MembershipDeniedError();
    const changed = target.revokeSessions({
      actor: actor.snapshot(),
      expectedConfigVersion: command.expectedConfigVersion,
    });
    await repository.save(changed, {
      expectedConfigVersion: command.expectedConfigVersion,
      actorUserId: binding.actorId,
      eventId: randomUUID(),
      reason: 'authentication_revoked',
    });
    this.binding(scope, 'exclusive');
    return changed.snapshot();
  }

  private binding(scope: TransactionScope, mode: 'shared' | 'exclusive'): TrustedTenantBinding {
    return this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode,
    });
  }
}
