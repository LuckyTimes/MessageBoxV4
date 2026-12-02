import { Injectable } from '@nestjs/common';
import { ConnectionFacade } from '#modules/connections';
import { IdentityFacade, type MembershipState } from '#modules/identity';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { UserPolicyOwnerFacts } from '#modules/access';
import type { TransactionScope } from '#platform/database/transaction-scope';

@Injectable()
export class UserPolicyAccountFacts {
  constructor(
    private readonly connections: ConnectionFacade,
    private readonly identity: IdentityFacade,
    private readonly transactions: TransactionRunner,
  ) {}
  async execute(
    scope: TransactionScope,
    userId: string,
    accountIds: readonly string[],
  ): Promise<UserPolicyOwnerFacts> {
    const ids = Object.freeze([...accountIds]);
    const member = await this.readMember(scope, userId);
    const accounts: UserPolicyOwnerFacts['accounts'][number][] = [];
    for (let offset = 0; offset < ids.length; offset += 100) {
      const result = await this.connections.findPolicyAccounts(scope, {
        accountIds: ids.slice(offset, offset + 100),
      });
      if (result.status !== 'found') throw new DatabaseUnavailableError();
      accounts.push(...result.accounts);
      this.requireScope(scope);
    }
    const current = await this.readMember(scope, userId);
    if (current.configVersion !== member.configVersion || current.role !== member.role)
      throw new DatabaseUnavailableError();
    return Object.freeze({
      tenantId: scope.tenantId,
      userId,
      identityConfigVersion: member.configVersion.toString(),
      role: member.role,
      accounts: Object.freeze(accounts),
    });
  }
  private async readMember(scope: TransactionScope, userId: string): Promise<MembershipState> {
    this.requireScope(scope);
    const member = await this.identity.findMembership(scope, { userId });
    this.requireScope(scope);
    if (member?.tenantId !== scope.tenantId || member.userId !== userId)
      throw new DatabaseUnavailableError();
    return member;
  }
  private requireScope(scope: TransactionScope): void {
    this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'exclusive',
    });
  }
}
