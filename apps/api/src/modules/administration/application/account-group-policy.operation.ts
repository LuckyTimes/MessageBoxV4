import { adminPrincipal } from './cabinet-credentials.js';
import { Injectable } from '@nestjs/common';
import {
  AccessFacade,
  AccountGroupPolicyFacade,
  type AccountGroupPolicyCommand,
  type AccountGroupPolicySnapshot,
  type AccountGroupOwnerFacts,
} from '#modules/access';
import { ConnectionFacade } from '#modules/connections';
import { DomainError } from '#shared/domain/domain-error';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { AccountGroupPolicyEffects } from './account-group-policy-changes.js';

class AccountGroupTargetUnavailableError extends DomainError {
  readonly code = 'RESOURCE_UNAVAILABLE';
  readonly kind = 'not_found';
  constructor() {
    super('Account group configuration is unavailable');
  }
}

@Injectable()
export class AccountGroupPolicyOperation {
  constructor(
    private readonly access: AccessFacade,
    private readonly policy: AccountGroupPolicyFacade,
    private readonly connections: ConnectionFacade,
    private readonly effects: AccountGroupPolicyEffects,
  ) {}
  async read(
    scope: TransactionScope,
    proof: object,
    target: string,
  ): Promise<AccountGroupPolicySnapshot> {
    const permission = await this.permission(scope, proof, 'account_groups_read');
    const account = await this.connections.findAdministration(
      scope,
      adminPrincipal(proof).proof,
      target,
    );
    if (account?.id !== target || account.tenantId !== scope.tenantId || account.archived)
      throw new AccountGroupTargetUnavailableError();
    const result = await this.policy.read(scope, permission, { accountId: target });
    await this.access.revalidateAdministration(scope, permission);
    return result;
  }
  async change(
    scope: TransactionScope,
    proof: object,
    input: Readonly<{
      command: AccountGroupPolicyCommand;
      binding: TrustedTenantBinding;
      correlationId: string;
    }>,
  ): Promise<AccountGroupPolicySnapshot> {
    const permission = await this.permission(scope, proof, 'account_groups_replace');
    const owner = await this.owner(scope, input.command.accountId);
    const result = await this.policy.change(scope, permission, { command: input.command, owner });
    if (result.changed)
      await this.effects.apply(scope, input.binding, {
        accountId: input.command.accountId,
        correlationId: input.correlationId,
        prunedUsers: result.prunedUsers,
      });
    await this.access.revalidateAdministration(scope, permission);
    return result.snapshot;
  }
  private async permission(
    scope: TransactionScope,
    proof: object,
    operation: 'account_groups_read' | 'account_groups_replace',
  ): Promise<object> {
    const context = await this.access.resolveCurrentContext(scope, adminPrincipal(proof));
    return this.access.authorizeAdministration(scope, context, { operation, targetUserIds: [] });
  }
  private async owner(scope: TransactionScope, target: string): Promise<AccountGroupOwnerFacts> {
    const result = await this.connections.findPolicyAccounts(scope, { accountIds: [target] });
    const account =
      result.status === 'found' && result.accounts.length === 1 ? result.accounts[0] : undefined;
    if (account?.accountId !== target || account.tenantId !== scope.tenantId || account.archived)
      throw new AccountGroupTargetUnavailableError();
    return Object.freeze({
      accountId: account.accountId,
      tenantId: account.tenantId,
      archived: account.archived,
    });
  }
}
