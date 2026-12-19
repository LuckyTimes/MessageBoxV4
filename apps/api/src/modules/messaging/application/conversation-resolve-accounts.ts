import { isDeepStrictEqual } from 'node:util';
import { Inject, Injectable } from '@nestjs/common';
import { PrivateDeliveryCredentials } from './private-delivery-credentials.js';
import { workspaceKind, WorkspaceReadDeniedError } from './cabinet-credentials.js';
import type { MessageBoxResolveAccountsResponse } from '@app/contracts';
import {
  ResolveAccountsProjection,
  type CurrentAccessProjection,
  type ReadCurrentAccess,
} from '#modules/access';
import {
  TransactionBusyError,
  TransactionRunner,
  type TransactionRequest,
} from '#platform/database/transaction-runner';
import type { LockKey, TransactionScope } from '#platform/database/transaction-scope';
import {
  ConversationResolveProvider,
  type ConversationResolveCapabilities,
} from '../domain/conversation-resolve.js';
import {
  ConversationResolveChannel,
  type ResolveAccountCandidate,
} from './conversation-resolve.ports.js';
import {
  admitResolveCapabilities,
  supportsResolveKind,
} from './conversation-resolve-observation.js';

type AccountOption = MessageBoxResolveAccountsResponse['accounts'][number];
type AddressKind = AccountOption['addressKinds'][number];
type AccountObservations = Map<AddressKind, ConversationResolveCapabilities | null>;
const addressKinds = ['phone', 'username'] as const;
const pageSize = 100;
const connectorBatchSize = 8;

@Injectable()
export class ConversationResolveAccounts {
  @Inject(PrivateDeliveryCredentials)
  private readonly credentials: PrivateDeliveryCredentials | null = null;
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly channels: ConversationResolveChannel,
    private readonly provider: ConversationResolveProvider,
    registration: ResolveAccountsProjection,
  ) {
    registration.register(this.read.bind(this), async (headers) => {
      if (workspaceKind(headers) !== 'full_iframe') throw new WorkspaceReadDeniedError();
      const session = await this.credentials?.integration(headers, false);
      if (!session) throw new WorkspaceReadDeniedError();
      return session.proof;
    });
  }

  private async read(
    proof: object,
    signal: AbortSignal,
    current: ReadCurrentAccess,
  ): Promise<MessageBoxResolveAccountsResponse> {
    const tenantId = this.channels.tenantId(proof);
    const authority: LockKey = {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'exclusive',
    };
    const request = {
      admission: proof,
      operationId: 'access:resolve-accounts',
      signal,
      locks: [authority],
    };
    for (let attempt = 0; attempt < 2; attempt++) {
      const first = await this.transactions.run(request, async (scope) => {
        const access = await current(scope);
        return { access, accounts: await this.catalog(scope, access) };
      });
      const eligible = await this.eligible(request, authority, first.access, first.accounts);
      const observed = await this.observe(eligible, signal);
      const result = await this.transactions.run(request, async (scope) => {
        const access = await current(scope);
        if (!isDeepStrictEqual(first.access, access)) return null;

        // T10X protects the complete owning catalog during the final comparison.
        const accounts = await this.catalog(scope, access);
        const byId = new Map(accounts.map((account) => [account.route.account.accountId, account]));
        const options: AccountOption[] = [];
        for (const candidate of eligible) {
          const { route, name } = candidate;
          const { accountId: id, provider } = route.account;
          if (!isDeepStrictEqual(candidate, byId.get(id))) continue;
          const addressKinds = this.confirmedKinds(route, observed.get(candidate));
          if (addressKinds.length) options.push({ id, name, provider, addressKinds });
        }
        await current(scope);
        return { accessRevision: access.accessRevision, accounts: options };
      });
      if (result !== null) return result;
    }
    throw new TransactionBusyError();
  }

  private async catalog(
    scope: TransactionScope,
    access: CurrentAccessProjection,
  ): Promise<ResolveAccountCandidate[]> {
    const selection = access.sendPolicy;
    const selected = selection.mode === 'selected' ? new Set(selection.accountIds) : null;
    if (selected?.size === 0) return [];
    const accounts: ResolveAccountCandidate[] = [];
    let after: string | undefined;
    do {
      const page = await this.channels.catalog(scope, {
        limit: pageSize,
        ...(after ? { after } : {}),
      });
      accounts.push(
        ...page.candidates.filter(
          ({ route }) => selected === null || selected.has(route.account.accountId),
        ),
      );
      after = page.after;
    } while (after !== undefined);
    return accounts;
  }

  private async eligible(
    request: TransactionRequest,
    tenantLock: LockKey,
    access: CurrentAccessProjection,
    accounts: ResolveAccountCandidate[],
  ): Promise<ResolveAccountCandidate[]> {
    const result: ResolveAccountCandidate[] = [];
    for (let offset = 0; offset < accounts.length; offset += pageSize) {
      const page = accounts.slice(offset, offset + pageSize);
      const accountIds = page.map(({ route }) => route.account.accountId);
      const locks = accountIds.map((resourceId): LockKey => ({
        rank: 20,
        namespace: 'connections-account',
        tenantId: tenantLock.tenantId,
        resourceId,
        mode: 'shared',
      }));
      const eligible = await this.transactions.run(
        { ...request, locks: [{ ...tenantLock, mode: 'shared' }, ...locks] },
        (scope) => this.channels.eligible(scope, request.admission, accountIds),
      );
      if (
        eligible.accessRevision !== access.accessRevision ||
        eligible.accessConfigVersion !== access.configVersion
      )
        return [];
      const allowed = new Set(eligible.accountIds);
      result.push(...page.filter(({ route }) => allowed.has(route.account.accountId)));
    }
    return result;
  }

  private async observe(accounts: ResolveAccountCandidate[], signal: AbortSignal) {
    const result = new Map<ResolveAccountCandidate, AccountObservations>();
    for (
      let offset = 0;
      offset < accounts.length && !signal.aborted;
      offset += connectorBatchSize
    ) {
      await Promise.all(
        accounts.slice(offset, offset + connectorBatchSize).map(async (account) => {
          const observed: AccountObservations = new Map();
          await Promise.all(
            addressKinds.map(async (kind) => {
              if (!supportsResolveKind(account.route, kind)) return;
              const observe = this.provider.nativeAdmission?.(account.route, kind);
              if (observe) observed.set(kind, await observe(signal));
            }),
          );
          result.set(account, observed);
        }),
      );
    }
    return result;
  }

  private confirmedKinds(
    route: ResolveAccountCandidate['route'],
    observed?: AccountObservations,
  ): AddressKind[] {
    return addressKinds.filter((kind) => {
      if (!supportsResolveKind(route, kind)) return false;
      const capabilities = this.provider.nativeAdmission?.(route, kind)
        ? (observed?.get(kind) ?? null)
        : this.provider.capabilities(route.account, kind, route);
      return admitResolveCapabilities(route, kind, capabilities).status === 'ready';
    });
  }
}
