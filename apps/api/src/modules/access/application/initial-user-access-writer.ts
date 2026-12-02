import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AccessRecordIds, GrantsStateRepository, GroupGrantsRepository } from './groups-policy.js';
import type { SendPolicy } from '../domain/groups-policy.js';
import type { InitializedMemberAccess } from './access-initialization.facade.js';

export interface InitialUserAccessWrite {
  readonly userId: string;
  readonly groupIds: readonly string[];
  readonly policy: SendPolicy;
  readonly expectedRevision: number;
}
@Injectable()
export class InitialUserAccessWriter {
  constructor(
    private readonly grants: GrantsStateRepository,
    private readonly groups: GroupGrantsRepository,
    private readonly ids: AccessRecordIds,
  ) {}
  async initialize(
    scope: TransactionScope,
    input: InitialUserAccessWrite,
  ): Promise<InitializedMemberAccess> {
    await this.groups.validateInitialUserGroups(scope, input);
    await this.grants.initializeUser(scope, {
      id: this.ids.next(),
      userId: input.userId,
      policy: input.policy,
    });
    await this.groups.initializeUserGroups(scope, input);
    const accessRevision = await this.grants.finalizeAuthorityChange(scope, {
      expectedRevision: input.expectedRevision,
      eventId: this.ids.next(),
    });
    return Object.freeze({ userId: input.userId, configVersion: 1, accessRevision });
  }
}
