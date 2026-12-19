import { isDeepStrictEqual } from 'node:util';
import { Injectable } from '@nestjs/common';
import { WorkspaceFacade } from '#modules/workspaces';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { HistoryAccountsFacade } from '../application/history-accounts.facade.js';
import type { RunAssignedRuntime } from './platform-runtime-inventory.js';
import { PlatformProcessResources } from './platform-connector-runtime.js';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { ConnectionFacade } from '../application/provider-accounts.js';
import {
  ProviderAccountLifecycleFacade,
  ProviderStopRepository,
  type AccountStopStatus,
  type RuntimeAccountIdentity,
  type RuntimeAccountKey,
  type RuntimeAllocation,
} from '../application/provider-account-lifecycle.js';
import type { StopSnapshot, StopOutcome } from '../domain/provider-account-lifecycle.js';
import {
  ProviderAccountUnavailableError,
  type ProviderAccount,
} from '../domain/provider-accounts.js';

@Injectable()
export class RuntimeAccountMetadata {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly workspaces: WorkspaceFacade,
    private readonly histories: HistoryAccountsFacade,
  ) {}

  assertFences(scope: TransactionScope, accountId: string): string {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'exclusive',
    });
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: scope.tenantId,
      resourceId: accountId,
      mode: 'exclusive',
    });
    return binding.actorId;
  }

  async current(
    scope: TransactionScope,
    account: ProviderAccount,
  ): Promise<RuntimeAccountIdentity> {
    const workspace = await this.workspaces.requireActive(scope);
    const [history] = await this.histories.read(scope, { accountIds: [account.id] });
    const native = account.nativeBinding;
    if (!native || !history?.nativeIdentityFingerprint || workspace.tenantId !== account.tenantId)
      throw new ProviderAccountUnavailableError();
    if (
      history.accountId !== account.id ||
      history.provider !== account.provider ||
      history.configVersion !== account.configVersion ||
      history.accountGeneration !== account.accountGeneration
    )
      throw new ProviderAccountUnavailableError();
    return Object.freeze({
      tenantId: workspace.tenantId,
      namespaceId: workspace.namespaceId,
      workspaceRevision: workspace.lifecycleRevision,
      provider: account.provider,
      accountId: account.id,
      connectorId: native.connectorId,
      companyId: native.companyId,
      nativeAccountId: native.nativeAccountId,
      profile: native.profile,
      nativeIdentityFingerprint: history.nativeIdentityFingerprint,
      accountGeneration: account.accountGeneration,
      configRevision: account.configVersion,
      resourceRevision: account.resourceRevision,
    });
  }
}

type RuntimePermit = Readonly<{ controller: object; allocation: RuntimeAllocation }>;

@Injectable()
export class CurrentProviderAccountLifecycle extends ProviderAccountLifecycleFacade {
  readonly #runAssigned: RunAssignedRuntime;
  private readonly runtimePermits = new WeakMap<object, RuntimePermit>();
  constructor(
    private readonly accounts: ConnectionFacade,
    private readonly stops: ProviderStopRepository,
    private readonly metadata: RuntimeAccountMetadata,
    private readonly platform: PlatformProcessResources,
  ) {
    super();
    this.#runAssigned = platform.controllers.bindLifecycle();
  }
  private async currentRuntime(
    scope: TransactionScope,
    controller: object,
    accountId: string,
    signal: AbortSignal,
  ): Promise<RuntimeAllocation> {
    signal.throwIfAborted();
    const actorId = this.metadata.assertFences(scope, accountId);
    const account = await this.accounts.findCurrent(scope, accountId);
    if (
      !account?.nativeBinding ||
      !account.enabled ||
      account.archived ||
      account.tenantId !== scope.tenantId
    )
      throw new ProviderAccountUnavailableError();
    const stops = await this.stops.list(scope, account.id);
    // A current-generation stop contradicts a running intent, even on a partially recovered row.
    if (stops.some((stop) => stop.accountGeneration === account.accountGeneration))
      throw new ProviderAccountUnavailableError();
    const identity = await this.metadata.current(scope, account);
    const allocation = await this.platform.confirm(
      controller,
      identity,
      { actorId, credentialRef: account.nativeBinding.credentialRef },
      signal,
    );
    this.metadata.assertFences(scope, account.id);
    signal.throwIfAborted();
    return allocation;
  }

  openAssignedRuntime(
    controller: object,
    key: RuntimeAccountKey,
    signal: AbortSignal,
  ): Promise<object> {
    return this.#runAssigned(
      controller,
      key,
      { operationId: 'native-runtime:open', signal },
      async (scope, assigned) => {
        const permit = await this.openRuntime(
          scope,
          controller,
          assigned.account.accountId,
          signal,
        );
        if (!isDeepStrictEqual(assigned, this.runtimePermits.get(permit)?.allocation)) {
          this.revokeRuntime(controller, permit);
          throw new ProviderAccountUnavailableError();
        }
        return permit;
      },
    );
  }
  async requireAssignedRuntime(
    controller: object,
    permit: unknown,
    signal: AbortSignal,
  ): Promise<RuntimeAllocation> {
    if (typeof permit !== 'object' || permit === null) throw new ProviderAccountUnavailableError();
    const issued = this.runtimePermits.get(permit);
    if (issued?.controller !== controller) throw new ProviderAccountUnavailableError();
    try {
      const current = await this.#runAssigned(
        controller,
        issued.allocation.account,
        { operationId: 'native-runtime:require', signal },
        (scope, assigned) => {
          if (!isDeepStrictEqual(issued.allocation, assigned))
            throw new ProviderAccountUnavailableError();
          return this.requireRuntime(scope, controller, permit, signal);
        },
      );
      if (this.runtimePermits.get(permit) !== issued) throw new ProviderAccountUnavailableError();
      return current;
    } catch (error: unknown) {
      this.revokeRuntime(controller, permit);
      throw error;
    }
  }

  async openRuntime(
    scope: TransactionScope,
    controller: object,
    accountId: string,
    signal: AbortSignal,
  ): Promise<object> {
    const allocation = await this.currentRuntime(scope, controller, accountId, signal);
    const permit = Object.freeze({});
    this.runtimePermits.set(permit, { controller, allocation });
    return permit;
  }

  async requireRuntime(
    scope: TransactionScope,
    controller: object,
    permit: unknown,
    signal: AbortSignal,
  ): Promise<RuntimeAllocation> {
    if (typeof permit !== 'object' || permit === null) throw new ProviderAccountUnavailableError();
    const issued = this.runtimePermits.get(permit);
    if (!issued) throw new ProviderAccountUnavailableError();
    if (issued.controller !== controller || issued.allocation.account.tenantId !== scope.tenantId)
      throw new ProviderAccountUnavailableError();
    const actorId = this.metadata.assertFences(scope, issued.allocation.account.accountId);
    if (actorId !== issued.allocation.controllerId) throw new ProviderAccountUnavailableError();
    try {
      const current = await this.currentRuntime(
        scope,
        controller,
        issued.allocation.account.accountId,
        signal,
      );
      if (
        this.runtimePermits.get(permit) !== issued ||
        !isDeepStrictEqual(current, issued.allocation)
      )
        throw new ProviderAccountUnavailableError();
      return current;
    } catch (error: unknown) {
      this.runtimePermits.delete(permit);
      throw error;
    }
  }

  revokeRuntime(controller: object, permit: unknown): void {
    if (typeof permit !== 'object' || permit === null) return;
    if (this.runtimePermits.get(permit)?.controller === controller)
      this.runtimePermits.delete(permit);
  }

  async status(scope: TransactionScope, proof: unknown, id: string): Promise<AccountStopStatus> {
    const account = await this.accounts.findAdministration(scope, proof, id);
    if (!account) throw new ProviderAccountUnavailableError();
    const intents = await this.stops.list(scope, id);
    const latest = intents.at(-1);
    return {
      state: latest?.state ?? 'none',
      accountGeneration: latest?.accountGeneration ?? null,
      current: latest?.accountGeneration === account.accountGeneration,
    };
  }
  async open(scope: TransactionScope, proof: unknown, id: string): Promise<StopSnapshot | null> {
    const account = await this.accounts.findAdministration(scope, proof, id);
    if (!account) throw new ProviderAccountUnavailableError();
    if (account.enabled) return null;
    const intents = await this.stops.list(scope, id);
    const intent = intents.find(
      (entry) =>
        entry.accountGeneration === account.accountGeneration &&
        (entry.state === 'pending' || entry.state === 'unknown'),
    );
    if (!intent) return null;
    if (JSON.stringify(intent.nativeBinding) !== JSON.stringify(account.nativeBinding))
      throw new ProviderAccountUnavailableError();
    return Object.freeze({ account, intent });
  }
  async finish(
    scope: TransactionScope,
    proof: unknown,
    input: Readonly<{ snapshot: StopSnapshot; outcome: StopOutcome }>,
  ): Promise<boolean> {
    const current = await this.open(scope, proof, input.snapshot.account.id);
    if (!current || JSON.stringify(current) !== JSON.stringify(input.snapshot)) return false;
    return this.stops.finish(scope, current, input.outcome);
  }
}
