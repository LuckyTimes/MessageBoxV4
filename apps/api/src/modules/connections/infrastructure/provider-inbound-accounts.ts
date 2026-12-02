import { InboundGatewayServicePolicy } from './inbound-gateway-service-policy.js';
import type { NativeInboundServiceOperation } from '#modules/access';
import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { ConnectionFacade } from '../application/provider-accounts.js';
import type { HistoryAccount } from '../application/history-accounts.facade.js';
import type { ProviderAccount } from '../domain/provider-accounts.js';
import { HistoryAccountsFacade } from '../application/history-accounts.facade.js';
import { ProviderInboundUnavailableError, type InboundOrigin } from '../domain/provider-inbound.js';
@Injectable()
export class CurrentInboundAccounts {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly accounts: ConnectionFacade,
    private readonly histories: HistoryAccountsFacade,
    private readonly service: InboundGatewayServicePolicy,
  ) {}
  private binding(
    scope: TransactionScope,
    accountId: string,
  ): Readonly<{ tenantId: string; actorId: string }> {
    const tenantId = scope.tenantId;
    const tenant = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'shared',
    });
    const account = this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: accountId,
      mode: 'shared',
    });
    if (
      account.tenantId !== tenantId ||
      tenant.tenantId !== tenantId ||
      tenant.actorId !== account.actorId
    )
      throw new ProviderInboundUnavailableError();
    return tenant;
  }
  async capture(
    scope: TransactionScope,
    accountId: string,
  ): Promise<Readonly<{ origin: InboundOrigin; actorId: string }>> {
    const binding = this.binding(scope, accountId);
    const account = await this.accounts.findCurrent(scope, accountId);
    this.binding(scope, accountId);
    if (
      account?.tenantId !== binding.tenantId ||
      !account.enabled ||
      account.archived ||
      account.nativeConnected !== true ||
      !account.nativeBinding
    )
      throw new ProviderInboundUnavailableError();
    const history = (await this.histories.read(scope, { accountIds: [accountId] }))[0];
    this.binding(scope, accountId);
    this.requireHistory(account, history);
    if (!history?.nativeIdentityFingerprint || !history.effectiveCutoff)
      throw new ProviderInboundUnavailableError();
    const native = account.nativeBinding;
    return Object.freeze({
      actorId: binding.actorId,
      origin: Object.freeze({
        tenantId: binding.tenantId,
        accountId,
        provider: account.provider,
        connectorId: native.connectorId,
        companyId: native.companyId,
        nativeAccountId: native.nativeAccountId,
        profile: native.profile,
        nativeIdentityFingerprint: history.nativeIdentityFingerprint,
        accountGeneration: account.accountGeneration,
        configVersion: account.configVersion,
        resourceRevision: account.resourceRevision,
        effectiveCutoff: history.effectiveCutoff,
      }),
    });
  }
  async captureService(
    scope: TransactionScope,
    accountId: string,
    proof: unknown,
    operation: NativeInboundServiceOperation,
  ): Promise<Readonly<{ origin: InboundOrigin; actorId: string }>> {
    const check = await this.service.guard(scope, proof, operation);
    const current = await this.capture(scope, accountId);
    await check();
    return current;
  }
  private requireHistory(account: ProviderAccount, history: HistoryAccount | undefined): void {
    if (
      history?.accountId !== account.id ||
      history.accountGeneration !== account.accountGeneration ||
      history.configVersion !== account.configVersion
    )
      throw new ProviderInboundUnavailableError();
  }
}
