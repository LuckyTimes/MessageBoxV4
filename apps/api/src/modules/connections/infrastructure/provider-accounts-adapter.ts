import { CabinetSsoFacade } from '#modules/integrations';
import { Inject, Injectable } from '@nestjs/common';
import { MessageBoxUuid } from '@app/contracts';
import { AccessFacade } from '#modules/access';
import { WorkspaceFacade } from '#modules/workspaces';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  ConnectionFacade,
  ProviderAccountRepository,
  type CreateProviderAccount,
  type AccountCatalogRequest,
  type PolicyAccountFactsRequest,
  type PolicyAccountFactsResult,
} from '../application/provider-accounts.js';
import {
  InvalidProviderAccountError,
  ProviderAccountAdministrationDeniedError,
  type AccountMutation,
  type AccountChange,
  type ProviderAccount,
  type AccountStopIntent,
} from '../domain/provider-accounts.js';

function accountId(value: string): string {
  const parsed = MessageBoxUuid.safeParse(value);
  if (!parsed.success) throw new InvalidProviderAccountError();
  return parsed.data.toLowerCase();
}
@Injectable()
export class CurrentConnectionFacade extends ConnectionFacade {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly access: AccessFacade,
    private readonly workspaces: WorkspaceFacade,
    private readonly accounts: ProviderAccountRepository,
  ) {
    super();
  }
  async catalog(
    scope: TransactionScope,
    proof: unknown,
    request: AccountCatalogRequest,
  ): Promise<readonly ProviderAccount[]> {
    const command = Object.freeze({
      limit: request.limit,
      ...(request.after ? { after: accountId(request.after) } : {}),
    });
    this.assertPolicyAuthority(scope);
    const kind = this.cabinet?.owns(proof) ? 'full_iframe' : 'local_cookie';
    const context = await this.access.resolveCurrentContext(scope, { kind, proof });
    await this.checkCatalog(scope, context);
    const result = await this.accounts.catalog(scope, command);
    await this.checkCatalog(scope, context);
    return result;
  }
  async catalogForResolve(
    scope: TransactionScope,
    request: AccountCatalogRequest,
  ): Promise<readonly ProviderAccount[]> {
    this.assertPolicyAuthority(scope);
    await this.workspaces.requireActive(scope);
    return this.accounts.catalog(scope, request);
  }
  private async checkCatalog(scope: TransactionScope, context: unknown): Promise<void> {
    this.assertPolicyAuthority(scope);
    await this.workspaces.requireActive(scope);
    const current = await this.access.currentProjection(scope, context);
    if (current.role !== 'tenant_admin') throw new ProviderAccountAdministrationDeniedError();
    this.assertPolicyAuthority(scope);
  }
  async findPolicyAccounts(
    scope: TransactionScope,
    request: PolicyAccountFactsRequest,
  ): Promise<PolicyAccountFactsResult> {
    const ids = Object.freeze(request.accountIds.map(accountId));
    if (ids.length > 100 || new Set(ids).size !== ids.length)
      throw new InvalidProviderAccountError();
    this.assertPolicyAuthority(scope);
    await this.workspaces.requireActive(scope);
    this.assertPolicyAuthority(scope);
    const result = await this.accounts.findPolicyAccounts(scope, { accountIds: ids });
    this.assertPolicyAuthority(scope);
    await this.workspaces.requireActive(scope);
    this.assertPolicyAuthority(scope);
    return result;
  }
  private assertPolicyAuthority(scope: TransactionScope): void {
    this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'exclusive',
    });
  }
  async findCurrent(scope: TransactionScope, value: string): Promise<ProviderAccount | null> {
    const id = accountId(value);
    this.assertAccount(scope, id, 'shared');
    await this.workspaces.requireActive(scope);
    const result = await this.accounts.find(scope, id);
    await this.workspaces.requireActive(scope);
    this.assertAccount(scope, id, 'shared');
    return result;
  }
  async findAdministration(
    scope: TransactionScope,
    proof: unknown,
    value: string,
  ): Promise<ProviderAccount | null> {
    const id = accountId(value);
    const context = await this.administration(scope, proof, id, 'shared');
    const result = await this.accounts.find(scope, id);
    await this.checkAdministration(scope, context, id, 'shared');
    return result;
  }
  async create(
    scope: TransactionScope,
    proof: unknown,
    input: CreateProviderAccount,
  ): Promise<ProviderAccount> {
    const command = Object.freeze({
      id: accountId(input.id),
      provider: input.provider,
      name: input.name,
    });
    const context = await this.administration(scope, proof, command.id, 'exclusive');
    const result = await this.accounts.create(scope, command);
    await this.checkAdministration(scope, context, command.id, 'exclusive');
    return result;
  }
  async change(
    scope: TransactionScope,
    proof: unknown,
    value: string,
    input: AccountMutation,
  ): Promise<AccountChange> {
    const id = accountId(value);
    const command = Object.freeze({ ...input });
    const context = await this.administration(scope, proof, id, 'exclusive');
    const result = await this.accounts.change(scope, id, command);
    await this.checkAdministration(scope, context, id, 'exclusive');
    return result;
  }
  async pendingStops(
    scope: TransactionScope,
    proof: unknown,
    value: string,
  ): Promise<readonly AccountStopIntent[]> {
    const id = accountId(value);
    const context = await this.administration(scope, proof, id, 'shared');
    const result = await this.accounts.pendingStops(scope, id);
    await this.checkAdministration(scope, context, id, 'shared');
    return result;
  }
  private async administration(
    scope: TransactionScope,
    proof: unknown,
    id: string,
    mode: 'shared' | 'exclusive',
  ): Promise<object> {
    this.assertAccount(scope, id, mode);
    const kind = this.cabinet?.owns(proof) ? 'full_iframe' : 'local_cookie';
    const context = await this.access.resolveCurrentContext(scope, { kind, proof });
    await this.checkAdministration(scope, context, id, mode);
    return context;
  }
  private async checkAdministration(
    scope: TransactionScope,
    context: unknown,
    id: string,
    mode: 'shared' | 'exclusive',
  ): Promise<void> {
    this.assertAccount(scope, id, mode);
    const current = await this.access.currentProjection(scope, context);
    if (current.role !== 'tenant_admin') throw new ProviderAccountAdministrationDeniedError();
    this.assertAccount(scope, id, mode);
  }
  private assertAccount(scope: TransactionScope, id: string, mode: 'shared' | 'exclusive'): void {
    this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode,
    });
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: scope.tenantId,
      resourceId: id,
      mode,
    });
  }
}
