import { Injectable } from '@nestjs/common';
import { isDeepStrictEqual } from 'node:util';
import type { NativeAccountBootstrapAttempt } from '#platform/database/native-account-service';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  PlatformRuntimeInventorySource,
  type RuntimeAllocation,
} from '../application/provider-account-lifecycle.js';
import { ConnectionFacade } from '../application/provider-accounts.js';
import type {
  AssignedInboundRoute,
  InboundServiceProof,
  InboundSourceSnapshot,
  InboundServicePrincipal,
  NativeInboundSource,
} from '../application/provider-inbound-source.facade.js';
import type { ProviderInboundRegistration } from '../application/provider-inbound.facade.js';
import { AssignedProviderJournalTransport } from './assigned-provider-journal-transport.js';
import { WhatsAppInboundAdapter } from './whatsapp-adapter-adapter.js';
import { ProviderInboundUnavailableError, type InboundOrigin } from '../domain/provider-inbound.js';
import { PlatformConnectorRuntime } from './platform-connector-runtime.js';
import { CurrentInboundAccounts } from './provider-inbound-accounts.js';
import { captureSourceSnapshot } from './provider-inbound-source-validation.js';
import { fingerprint } from './provider-inbound-validation.js';

type Current = InboundSourceSnapshot & Readonly<{ workspaceRevision: number }>;

// Only the assigned process constructs this route. Its allocation has no history cutoff.
class AssignedProviderRoute implements AssignedInboundRoute {
  readonly purpose = 'assigned_provider_journal';
  readonly #identity: Omit<InboundOrigin, 'effectiveCutoff'>;
  get origin(): Omit<InboundOrigin, 'effectiveCutoff'> {
    return this.#identity;
  }
  static owns(value: unknown): value is AssignedProviderRoute {
    return value !== null && typeof value === 'object' && #identity in value;
  }
  readonly runtimeEpoch: string;
  readonly workspaceRevision: number;
  constructor(allocation: RuntimeAllocation) {
    const account = allocation.account;
    this.#identity = Object.freeze({
      tenantId: account.tenantId,
      accountId: account.accountId,
      provider: account.provider,
      connectorId: account.connectorId,
      companyId: account.companyId,
      nativeAccountId: account.nativeAccountId,
      profile: account.profile,
      nativeIdentityFingerprint: account.nativeIdentityFingerprint,
      accountGeneration: account.accountGeneration,
      configVersion: account.configRevision,
      resourceRevision: account.resourceRevision,
    });
    this.runtimeEpoch = allocation.runtimeEpoch;
    this.workspaceRevision = account.workspaceRevision;
    Object.freeze(this);
  }
  matches(origin: InboundOrigin): boolean {
    return isDeepStrictEqual(origin, { ...this.origin, effectiveCutoff: origin.effectiveCutoff });
  }
}

function bindBootstrapOrigin(raw: InboundSourceSnapshot | AssignedInboundRoute) {
  const route = AssignedProviderRoute.owns(raw) ? raw : captureSourceSnapshot(raw);
  let origin = AssignedProviderRoute.owns(route) ? undefined : route.origin;
  let revision = AssignedProviderRoute.owns(route) ? route.workspaceRevision : undefined;
  return {
    tenantId: route.origin.tenantId,
    accountId: route.origin.accountId,
    requireSame(current: Current): void {
      const valid = AssignedProviderRoute.owns(route)
        ? route.matches(current.origin)
        : Date.parse(route.expiresAt) > Date.now();
      if (
        !valid ||
        current.runtimeEpoch !== route.runtimeEpoch ||
        (origin !== undefined && fingerprint(current.origin) !== fingerprint(origin)) ||
        (revision !== undefined && current.workspaceRevision !== revision)
      )
        throw new ProviderInboundUnavailableError();
      origin ??= current.origin;
      revision ??= current.workspaceRevision;
    },
  };
}

export function prepareInboundBootstrap(
  input: Readonly<{
    route: InboundSourceSnapshot | AssignedInboundRoute;
    current: (scope: TransactionScope) => Promise<Current>;
    issue: (scope: TransactionScope) => Promise<InboundServiceProof>;
    resolve: (proof: unknown) => InboundServicePrincipal;
    revoke: (proof: unknown) => void;
  }>,
): NativeAccountBootstrapAttempt {
  const target = bindBootstrapOrigin(input.route);
  return Object.freeze({
    tenantId: target.tenantId,
    accountId: target.accountId,
    revalidate: async (scope: TransactionScope): Promise<void> => {
      target.requireSame(await input.current(scope));
    },
    issue: async (scope: TransactionScope): Promise<InboundServiceProof> => {
      const proof = await input.issue(scope);
      try {
        target.requireSame(input.resolve(proof));
        return proof;
      } catch (error: unknown) {
        input.revoke(proof);
        throw error;
      }
    },
    revoke: input.revoke,
  });
}

type JournalTarget = Readonly<{ origin: InboundOrigin; credentialRef: string }>;
type JournalDependencies = Readonly<{
  inventory: PlatformRuntimeInventorySource;
  accounts: ConnectionFacade;
  inbound: CurrentInboundAccounts;
  platform: PlatformConnectorRuntime;
}>;

class AssignedProviderJournal implements NativeInboundSource {
  private readonly route: AssignedProviderRoute;
  private readonly closed = new AbortController();
  private bound = false;
  private target: JournalTarget | undefined;

  constructor(
    private readonly dependencies: JournalDependencies,
    private readonly controller: object,
    private readonly reference: object,
    private readonly targetRoute: Readonly<{ allocation: RuntimeAllocation; endpoint: string }>,
  ) {
    const { allocation } = targetRoute;
    if (allocation.route.provider !== allocation.account.provider)
      throw new ProviderInboundUnavailableError();
    this.route = new AssignedProviderRoute(allocation);
  }
  registerBackend(registration: ProviderInboundRegistration): void {
    const provider = this.route.origin.provider;
    if (provider === 'telegram') {
      registration.registerTelegram(this.resolveConnector);
      return;
    }
    const journal = new AssignedProviderJournalTransport(
      provider,
      this.targetRoute.endpoint,
      this.resolveConnector,
    );
    registration.register(provider === 'whatsapp' ? new WhatsAppInboundAdapter(journal) : journal);
  }
  bindIssuer(): void {
    if (this.bound || this.closed.signal.aborted) throw new ProviderInboundUnavailableError();
    this.bound = true;
  }
  resolve(reference: object): AssignedInboundRoute {
    if (reference !== this.reference || !this.bound || this.closed.signal.aborted)
      throw new ProviderInboundUnavailableError();
    return this.route;
  }
  private async requireAssignment(signal: AbortSignal): Promise<void> {
    try {
      const current = await this.dependencies.inventory.readCurrent(
        this.controller,
        this.route.origin,
        signal,
      );
      signal.throwIfAborted();
      if (!isDeepStrictEqual(current, this.targetRoute.allocation))
        throw new ProviderInboundUnavailableError();
    } catch (error: unknown) {
      // An observed withdrawal ends this reference even if the old manifest reappears.
      if (!signal.aborted) this.close();
      throw error;
    }
  }
  private async connector(target: JournalTarget, signal: AbortSignal) {
    const selected = await this.dependencies.platform.resolve(
      { ...target.origin, privateCredentialRef: target.credentialRef },
      signal,
    );
    if (
      selected?.selectionVersion !== this.targetRoute.allocation.connectorSelectionVersion ||
      selected.connector.origin !== this.targetRoute.endpoint
    )
      throw new ProviderInboundUnavailableError();
    return selected.connector;
  }
  async requireCurrent(scope: TransactionScope, reference: object): Promise<InboundSourceSnapshot> {
    const route = this.resolve(reference);
    if (scope.tenantId !== route.origin.tenantId) throw new ProviderInboundUnavailableError();
    const signal = AbortSignal.any([this.closed.signal, AbortSignal.timeout(6000)]);
    await this.requireAssignment(signal);
    const { accountId } = route.origin;
    const { origin } = await this.dependencies.inbound.capture(scope, accountId);
    const account = await this.dependencies.accounts.findCurrent(scope, accountId);
    const credentialRef = account?.nativeBinding?.credentialRef;
    if (!credentialRef || !this.route.matches(origin)) throw new ProviderInboundUnavailableError();
    const target = Object.freeze({ origin, credentialRef });
    await this.connector(target, signal);
    await this.requireAssignment(signal);
    if (this.target && !isDeepStrictEqual(this.target, target))
      throw new ProviderInboundUnavailableError();
    this.target ??= target;
    return Object.freeze({
      purpose: 'native_account_inbound',
      origin,
      runtimeEpoch: route.runtimeEpoch,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    });
  }
  private readonly resolveConnector = async (origin: InboundOrigin, signal: AbortSignal) => {
    const target = this.target;
    if (!target || !isDeepStrictEqual(target.origin, origin))
      throw new ProviderInboundUnavailableError();
    const active = AbortSignal.any([this.closed.signal, signal]);
    await this.requireAssignment(active);
    const connector = await this.connector(target, active);
    await this.requireAssignment(active);
    return connector;
  };
  close(): void {
    this.closed.abort();
    this.target = undefined;
  }
}

@Injectable()
export class AssignedProviderJournals {
  constructor(
    private readonly inventory: PlatformRuntimeInventorySource,
    private readonly accounts: ConnectionFacade,
    private readonly inbound: CurrentInboundAccounts,
    private readonly platform: PlatformConnectorRuntime,
  ) {}
  open(
    controller: object,
    reference: object,
    target: Readonly<{ allocation: RuntimeAllocation; endpoint: string }>,
  ): AssignedProviderJournal {
    return new AssignedProviderJournal(
      {
        inventory: this.inventory,
        accounts: this.accounts,
        inbound: this.inbound,
        platform: this.platform,
      },
      controller,
      reference,
      structuredClone(target),
    );
  }
}
