import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { ConnectionFacade } from '../application/provider-accounts.js';
import { HistoryAccountsFacade } from '../application/history-accounts.facade.js';
import {
  ProviderOutboundUnavailableError,
  type DispatchReadbackRecord,
  type NativeRoute,
  type NoSendReason,
} from '../domain/provider-outbound.js';
import type { ProviderAccount } from '../domain/provider-accounts.js';
import type { DeliveryAttemptSnapshot } from '../domain/delivery-observation.js';

type AccountSelector = Readonly<{
  tenantId: string;
  actorId: string;
  accountId: string;
  subjectId: string;
}>;
export interface OutboundAccountCapture {
  readonly selector: AccountSelector;
  readonly account: ProviderAccount;
  readonly route: NativeRoute;
  readonly effectiveCutoff: string;
}
export class OutboundAdmissionError extends ProviderOutboundUnavailableError {
  constructor(readonly reason: NoSendReason) {
    super();
  }
}
@Injectable()
export class CurrentOutboundAccounts {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly accounts: ConnectionFacade,
    private readonly histories: HistoryAccountsFacade,
  ) {}

  private fences(scope: TransactionScope, selector: AccountSelector): void {
    const required = [
      { rank: 10 as const, namespace: 'tenant-authority', resourceId: selector.tenantId },
      { rank: 20 as const, namespace: 'connections-account', resourceId: selector.accountId },
      { rank: 30 as const, namespace: 'messaging-subject', resourceId: selector.subjectId },
    ];
    for (const key of required) {
      const binding = this.transactions.assertActive(scope, {
        ...key,
        tenantId: selector.tenantId,
        mode: 'shared',
      });
      if (binding.tenantId !== selector.tenantId || binding.actorId !== selector.actorId)
        throw new OutboundAdmissionError('authority_unavailable');
    }
  }
  private async load(
    scope: TransactionScope,
    selector: AccountSelector,
  ): Promise<OutboundAccountCapture> {
    this.fences(scope, selector);
    const account = await this.accounts.findCurrent(scope, selector.accountId);
    this.fences(scope, selector);
    if (account?.tenantId !== selector.tenantId || !account.nativeBinding)
      throw new OutboundAdmissionError('stale_binding');
    const history = (await this.histories.read(scope, { accountIds: [account.id] }))[0];
    this.fences(scope, selector);
    if (
      history?.accountId !== account.id ||
      history.configVersion !== account.configVersion ||
      history.accountGeneration !== account.accountGeneration ||
      !history.nativeIdentityFingerprint ||
      history.effectiveCutoff === null
    )
      throw new OutboundAdmissionError('stale_binding');
    const native = Object.freeze({ ...account.nativeBinding });
    return Object.freeze({
      selector: Object.freeze({ ...selector }),
      account: Object.freeze({ ...account, nativeBinding: native }),
      effectiveCutoff: history.effectiveCutoff,
      route: Object.freeze({
        tenantId: account.tenantId,
        accountId: account.id,
        provider: account.provider,
        connectorId: native.connectorId,
        companyId: native.companyId,
        nativeAccountId: native.nativeAccountId,
        profile: native.profile,
        privateCredentialRef: native.credentialRef,
        nativeIdentityFingerprint: history.nativeIdentityFingerprint,
        accountGeneration: account.accountGeneration,
        configVersion: account.configVersion,
        resourceRevision: account.resourceRevision,
      }),
    });
  }
  private requireEnabled(captured: OutboundAccountCapture): void {
    if (
      !captured.account.enabled ||
      captured.account.archived ||
      captured.account.nativeConnected !== true
    )
      throw new OutboundAdmissionError('readiness_unknown');
  }
  async capture(
    scope: TransactionScope,
    record: DispatchReadbackRecord,
  ): Promise<OutboundAccountCapture> {
    const captured = await this.load(scope, record);
    this.requireEnabled(captured);
    const route = captured.route;
    if (
      route.provider !== record.provider ||
      route.nativeIdentityFingerprint !== record.nativeIdentityFingerprint ||
      route.accountGeneration !== record.accountGeneration ||
      route.configVersion !== record.configVersion ||
      route.resourceRevision !== record.resourceRevision
    )
      throw new OutboundAdmissionError('stale_binding');
    return captured;
  }
  async captureLookup(
    scope: TransactionScope,
    snapshot: DeliveryAttemptSnapshot,
  ): Promise<OutboundAccountCapture> {
    const captured = await this.load(scope, snapshot);
    if (
      captured.route.nativeIdentityFingerprint !== snapshot.nativeIdentityFingerprint ||
      captured.route.accountGeneration !== snapshot.accountGeneration
    )
      throw new OutboundAdmissionError('stale_binding');
    if (snapshot.purpose === 'retry') this.requireEnabled(captured);
    return captured;
  }
  async requireSame(scope: TransactionScope, previous: OutboundAccountCapture): Promise<void> {
    const current = await this.load(scope, previous.selector);
    if (JSON.stringify(previous) !== JSON.stringify(current))
      throw new OutboundAdmissionError('stale_binding');
  }
}
