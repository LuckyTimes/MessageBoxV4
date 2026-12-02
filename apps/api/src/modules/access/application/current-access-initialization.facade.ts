import { InitialAccountAccessWriter } from './initial-account-access-writer.js';
import { Injectable } from '@nestjs/common';
import { IdentityMembershipCreationFacade } from '#modules/identity';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AccessDeniedError, AccessFacade } from './access-policy.js';
import {
  AccessInitializationFacade,
  type InitializeMemberAccess,
  type InitializedMemberAccess,
} from './access-initialization.facade.js';
import { InitialUserAccessWriter } from './initial-user-access-writer.js';
import { SendPolicy } from '../domain/groups-policy.js';

@Injectable()
export class CurrentAccessInitializationFacade extends AccessInitializationFacade {
  constructor(
    private readonly access: AccessFacade,
    private readonly identity: IdentityMembershipCreationFacade,
    private readonly writer: InitialUserAccessWriter,
    private readonly accounts: InitialAccountAccessWriter,
  ) {
    super();
  }

  initializeAccount(scope: TransactionScope, proof: unknown, accountId: string): Promise<void> {
    return this.accounts.initialize(scope, proof, accountId);
  }

  async initializeMember(
    scope: TransactionScope,
    permission: unknown,
    input: InitializeMemberAccess,
  ): Promise<InitializedMemberAccess> {
    const snapshot = Object.freeze({
      newMembershipProof: input.newMembershipProof,
      groupIds: Object.freeze([...input.groupIds]),
      policy: SendPolicy.create(input.policy, []),
    });
    const current = await this.access.revalidateAdministration(scope, permission);
    if (
      current.tenantId !== scope.tenantId ||
      current.operation !== 'membership_create' ||
      current.targets.length !== 0
    )
      throw new AccessDeniedError();
    const member = await this.identity.revalidateNewMembership(scope, snapshot.newMembershipProof);
    if (member.tenantId !== scope.tenantId || !member.userEnabled || !member.membershipEnabled)
      throw new AccessDeniedError();
    return this.writer.initialize(scope, {
      userId: member.userId,
      groupIds: snapshot.groupIds,
      policy: snapshot.policy,
      expectedRevision: current.accessRevision,
    });
  }
}
