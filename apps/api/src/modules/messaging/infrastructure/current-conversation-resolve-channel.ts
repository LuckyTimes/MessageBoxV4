import { CabinetSsoFacade } from '#modules/integrations';
import { Inject, Injectable } from '@nestjs/common';
import { AccessFacade, SendEligibilityFacade, type SendEligibilitySnapshot } from '#modules/access';
import {
  ConnectionFacade,
  type NativeAccountBinding,
  type ProviderAccount,
  type ProviderDirectResolveRoute,
} from '#modules/connections';
import { LocalAuthenticationFacade } from '#modules/identity';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  ConversationResolveChannel,
  type ResolveAccountCandidate,
  type ResolveChannel,
} from '../application/conversation-resolve.ports.js';

function isCurrentAccount(
  account: ProviderAccount | null,
  scope: TransactionScope,
  accountId: string,
): account is ProviderAccount & { nativeBinding: NativeAccountBinding } {
  return (
    account !== null &&
    account.tenantId === scope.tenantId &&
    account.id === accountId &&
    account.enabled &&
    !account.archived &&
    account.nativeConnected === true &&
    account.nativeBinding !== null
  );
}

function resolveRoute(account: ProviderAccount & { nativeBinding: NativeAccountBinding }) {
  const { connectorId, companyId, nativeAccountId, profile, credentialRef } = account.nativeBinding;
  const route: ProviderDirectResolveRoute = Object.freeze({
    account: Object.freeze({
      tenantId: account.tenantId,
      accountId: account.id,
      provider: account.provider,
      accountGeneration: account.accountGeneration,
      configVersion: account.configVersion,
      resourceRevision: account.resourceRevision,
    }),
    connectorId,
    companyId,
    nativeAccountId,
    profile,
    privateCredentialRef: credentialRef,
  });
  return route;
}

@Injectable()
export class CurrentConversationResolveChannel extends ConversationResolveChannel {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  constructor(
    private readonly access: AccessFacade,
    private readonly sendEligibility: SendEligibilityFacade,
    private readonly connections: ConnectionFacade,
    private readonly authentication: LocalAuthenticationFacade,
  ) {
    super();
  }

  tenantId(proof: unknown): string {
    if (this.cabinet?.owns(proof)) return this.cabinet.resolve(proof).tenantId;
    return this.authentication.resolve(proof).tenantId;
  }

  async catalog(
    scope: TransactionScope,
    page: { limit: number; after?: string },
  ): Promise<{ candidates: readonly ResolveAccountCandidate[]; after: string | undefined }> {
    const accounts = await this.connections.catalogForResolve(scope, page);
    return {
      candidates: accounts
        .filter((account) => isCurrentAccount(account, scope, account.id))
        .map((account) => ({ name: account.name, route: resolveRoute(account) })),
      after: accounts.length === page.limit ? accounts.at(-1)?.id : undefined,
    };
  }

  async eligible(
    scope: TransactionScope,
    proof: unknown,
    accountIds: readonly string[],
  ): Promise<SendEligibilitySnapshot> {
    const context = await this.access.resolveCurrentContext(scope, {
      kind: this.cabinet?.owns(proof) ? 'full_iframe' : 'local_cookie',
      proof,
    });
    return this.sendEligibility.candidates(scope, context, { accountIds });
  }

  async find(
    scope: TransactionScope,
    proof: unknown,
    accountId: string,
  ): Promise<ResolveChannel | null> {
    const context = await this.access.resolveCurrentContext(scope, {
      kind: this.cabinet?.owns(proof) ? 'full_iframe' : 'local_cookie',
      proof,
    });
    const account = await this.connections.findCurrent(scope, accountId);
    if (!isCurrentAccount(account, scope, accountId)) return null;
    const eligible = await this.sendEligibility.candidates(scope, context, {
      accountIds: [accountId],
    });
    if (!eligible.accountIds.includes(accountId)) return null;
    const route = resolveRoute(account);
    return Object.freeze({
      account: route.account,
      route,
      accessRevision: eligible.accessRevision,
      accessConfigVersion: eligible.accessConfigVersion,
    });
  }
}
