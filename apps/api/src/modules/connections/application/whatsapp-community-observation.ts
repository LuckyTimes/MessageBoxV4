import { MessageBoxUuid } from '@app/contracts';
import type { TransactionRunner } from '#platform/database/transaction-runner';
import type { ConnectionFacade } from './provider-accounts.js';
import type { HistoryAccountsFacade } from './history-accounts.facade.js';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  ProviderAccountUnavailableError,
  type NativeAccountBinding,
  type ProviderAccount,
} from '../domain/provider-accounts.js';
import type { ProviderPort, ServerBoundAccount } from '../domain/provider-contract.js';
import {
  communityUnavailable,
  communityUnknown,
  isWhatsAppCommunityId,
  sameWhatsAppCommunityTarget,
  type WhatsAppCommunityObservation,
  type WhatsAppCommunityTarget,
} from '../domain/whatsapp-adapter.js';

import type {
  WhatsAppCommunityObservationFacade,
  WhatsAppCommunitySelection,
} from './whatsapp-community-observation.facade.js';
export {
  WhatsAppCommunityObservationFacade,
  type WhatsAppCommunitySelection,
} from './whatsapp-community-observation.facade.js';

type CommunityGrant = Readonly<{
  admission: unknown;
  tenantId: string;
  actorId: string;
  accountId: string;
  rootId: string;
  rootRevision: number;
  authorizationRevision: string;
  validUntilMs: number;
}>;

/** The owning workflow reauthorizes the opaque selection and exact root on every call.
 * It runs the callback under fresh T10/T20 and owning resource fences, returning after commit.
 */
export abstract class WhatsAppCommunityAuthority {
  abstract withCurrent<T>(
    selection: WhatsAppCommunitySelection,
    signal: AbortSignal,
    read: (scope: TransactionScope, grant: CommunityGrant) => Promise<T>,
  ): Promise<T>;
}

export type WhatsAppCommunityAccount = Readonly<{
  actorId: string;
  route: WhatsAppCommunityTarget['route'];
  binding: ServerBoundAccount;
}>;

export abstract class WhatsAppCommunityAccounts {
  abstract load(
    scope: TransactionScope,
    admission: unknown,
    accountId: string,
  ): Promise<WhatsAppCommunityAccount>;
}

type CommunityAccount = ProviderAccount & Readonly<{ nativeBinding: NativeAccountBinding }>;

function requireCommunityAccount(
  account: ProviderAccount | null,
  tenantId: string,
  accountId: string,
): asserts account is CommunityAccount {
  if (
    account?.id !== accountId ||
    account.tenantId !== tenantId ||
    account.archived ||
    account.provider !== 'whatsapp' ||
    !account.nativeBinding
  )
    throw new ProviderAccountUnavailableError();
}

function capabilityRoute(
  account: CommunityAccount,
): Omit<WhatsAppCommunityTarget['route'], 'nativeIdentityFingerprint'> {
  const { connectorId, companyId, nativeAccountId, profile } = account.nativeBinding;
  return Object.freeze({
    connectorId,
    companyId,
    nativeAccountId,
    profile,
    tenantId: account.tenantId,
    accountId: account.id,
    provider: 'whatsapp',
    accountGeneration: account.accountGeneration,
    configVersion: account.configVersion,
    resourceRevision: account.resourceRevision,
  });
}

export class CurrentWhatsAppCommunityAccounts extends WhatsAppCommunityAccounts {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly accounts: ConnectionFacade,
    private readonly histories: HistoryAccountsFacade,
  ) {
    super();
  }

  async load(
    scope: TransactionScope,
    admission: unknown,
    accountId: string,
  ): Promise<WhatsAppCommunityAccount> {
    const lock = {
      rank: 20 as const,
      namespace: 'connections-account',
      tenantId: scope.tenantId,
      resourceId: accountId,
      mode: 'shared' as const,
    };
    const { tenantId, actorId } = this.transactions.assertActive(scope, lock);
    const account = await this.accounts.findAdministration(scope, admission, accountId);
    requireCommunityAccount(account, tenantId, accountId);
    const [history] = await this.histories.read(scope, { accountIds: [accountId] });
    this.transactions.assertActive(scope, lock);
    if (
      history?.accountId !== accountId ||
      !history.nativeIdentityFingerprint ||
      history.provider !== account.provider ||
      history.accountGeneration !== account.accountGeneration ||
      history.configVersion !== account.configVersion
    )
      throw new ProviderAccountUnavailableError();
    const bound = capabilityRoute(account);
    return Object.freeze({
      route: Object.freeze({
        ...bound,
        nativeIdentityFingerprint: history.nativeIdentityFingerprint,
      }),
      actorId,
      binding: Object.freeze({
        ...bound,
        enabled: account.enabled,
        connected: account.nativeConnected === true,
        privateCredentialRef: account.nativeBinding.credentialRef,
      }),
    });
  }
}

export abstract class WhatsAppCommunityObserver {
  abstract observe(
    target: WhatsAppCommunityTarget,
    signal: AbortSignal,
  ): Promise<WhatsAppCommunityObservation>;
}

type Capture = WhatsAppCommunityAccount &
  Readonly<{
    scope: TransactionScope;
    target: WhatsAppCommunityTarget;
    validUntilMs: number;
  }>;
type ReadSupport =
  true | Extract<WhatsAppCommunityObservation, { status: 'unknown' | 'unavailable' }>;

function requireLive(signal: AbortSignal, validUntilMs: number): void {
  if (signal.aborted || !Number.isSafeInteger(validUntilMs) || Date.now() >= validUntilMs)
    throw new ProviderAccountUnavailableError();
}

function requireSameOwner(before: Capture, current: Capture): void {
  if (
    before.scope === current.scope ||
    before.actorId !== current.actorId ||
    !sameWhatsAppCommunityTarget(before.target, current.target) ||
    before.binding.enabled !== current.binding.enabled ||
    before.binding.connected !== current.binding.connected ||
    before.binding.privateCredentialRef !== current.binding.privateCredentialRef
  )
    throw new ProviderAccountUnavailableError();
}

function requireGrant(selection: WhatsAppCommunitySelection, grant: CommunityGrant): void {
  if (
    grant.accountId !== selection.accountId ||
    grant.rootId !== selection.rootId ||
    !Number.isSafeInteger(grant.rootRevision) ||
    grant.rootRevision < 0 ||
    !/^[a-f0-9]{64}$/u.test(grant.authorizationRevision)
  )
    throw new ProviderAccountUnavailableError();
}

const readBudgetMs = 5000;

export class ReadWhatsAppCommunity implements Pick<WhatsAppCommunityObservationFacade, 'observe'> {
  constructor(
    private readonly authority: WhatsAppCommunityAuthority,
    private readonly accounts: WhatsAppCommunityAccounts,
    private readonly capabilities: ProviderPort,
    private readonly observer: WhatsAppCommunityObserver,
  ) {}

  async observe(
    selection: WhatsAppCommunitySelection,
    signal: AbortSignal,
  ): Promise<WhatsAppCommunityObservation> {
    if (signal.aborted) return communityUnavailable('cancelled');
    const account = MessageBoxUuid.safeParse(selection.accountId);
    if (!account.success || !isWhatsAppCommunityId(selection.rootId))
      return communityUnavailable('authority_unavailable');

    const request = Object.freeze({
      authorization: selection.authorization,
      accountId: account.data.toLowerCase(),
      rootId: selection.rootId,
    });
    const active = AbortSignal.any([signal, AbortSignal.timeout(readBudgetMs)]);
    const stopped = Promise.withResolvers<WhatsAppCommunityObservation>();
    const closed = () =>
      communityUnavailable(signal.aborted ? 'cancelled' : 'provider_unavailable');
    const abort = (): void => {
      stopped.resolve(closed());
    };
    active.addEventListener('abort', abort, { once: true });
    try {
      const result = await Promise.race([this.readAuthorized(request, active), stopped.promise]);
      return active.aborted ? closed() : result;
    } catch {
      return active.aborted ? closed() : communityUnavailable('authority_unavailable');
    } finally {
      active.removeEventListener('abort', abort);
    }
  }

  private async readAuthorized(
    request: WhatsAppCommunitySelection,
    signal: AbortSignal,
  ): Promise<WhatsAppCommunityObservation> {
    const before = await this.capture(request, signal);
    requireLive(signal, before.validUntilMs);
    if (!before.binding.enabled || !before.binding.connected)
      return communityUnavailable('provider_unavailable');

    const support = await readWhatsAppCommunitySupport(this.capabilities, before.binding, signal);
    requireLive(signal, before.validUntilMs);
    const ready = await this.capture(request, signal);
    requireSameOwner(before, ready);
    requireLive(signal, Math.min(before.validUntilMs, ready.validUntilMs));
    if (support !== true) return support;

    const result = await this.observer.observe(ready.target, signal);
    requireLive(signal, Math.min(before.validUntilMs, ready.validUntilMs));
    const after = await this.capture(request, signal);
    requireSameOwner(ready, after);
    requireSameOwner(before, after);
    requireLive(signal, Math.min(before.validUntilMs, ready.validUntilMs, after.validUntilMs));
    return result;
  }

  private capture(selection: WhatsAppCommunitySelection, signal: AbortSignal): Promise<Capture> {
    return this.authority.withCurrent(selection, signal, async (scope, grant) => {
      const current = Object.freeze({ ...grant });
      requireLive(signal, current.validUntilMs);
      requireGrant(selection, current);
      const account = await this.accounts.load(scope, current.admission, selection.accountId);
      requireLive(signal, current.validUntilMs);
      if (
        account.route.accountId !== selection.accountId ||
        account.route.tenantId !== current.tenantId ||
        account.actorId !== current.actorId
      )
        throw new ProviderAccountUnavailableError();
      const target = Object.freeze({
        route: account.route,
        authorizationRevision: current.authorizationRevision,
        rootId: current.rootId,
        rootRevision: current.rootRevision,
      });
      return Object.freeze({ ...account, scope, target, validUntilMs: current.validUntilMs });
    });
  }
}

export async function readWhatsAppCommunitySupport(
  capabilities: ProviderPort,
  binding: ServerBoundAccount,
  signal: AbortSignal,
): Promise<ReadSupport> {
  try {
    const result = await capabilities.readCapabilities(binding, signal);
    if (result.status === 'cancelled') return communityUnavailable('cancelled');
    if (result.status === 'unavailable') return communityUnavailable('provider_unavailable');
    if (result.status !== 'observed') return communityUnknown('capability');

    const matching = result.facts.filter(
      (fact) =>
        fact.operation === 'community.hierarchy' &&
        fact.chatKind === 'group' &&
        fact.direction === 'not_applicable',
    );
    const fact = matching[0];
    if (matching.length !== 1 || fact?.presence !== 'explicit')
      return communityUnknown('capability');
    if (fact.support === true) return true;
    return fact.support === false
      ? communityUnavailable('unsupported')
      : communityUnknown('capability');
  } catch {
    return communityUnavailable('provider_unavailable');
  }
}
