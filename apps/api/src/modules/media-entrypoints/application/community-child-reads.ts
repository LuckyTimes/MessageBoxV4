import { isDeepStrictEqual } from 'node:util';
import { MessageBoxUuid } from '@app/contracts';
import { Injectable, Optional } from '@nestjs/common';
import { AccessFacade, AccessReadFacade } from '#modules/access';
import {
  ConnectionFacade,
  HistoryAccountsFacade,
  type WhatsAppCommunityObservation,
} from '#modules/connections';
import {
  CommunityDialogReader,
  type CommunityDialogLookup,
  type CommunityDialogRead,
} from '#modules/messaging';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { LockKey, LockPlan, TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';

type CommunityCredential =
  | Readonly<{ kind: 'local_cookie'; proof: unknown; scopeRevision: null }>
  | Readonly<{ kind: 'dialog_iframe' | 'full_iframe'; proof: unknown; scopeRevision: number }>;

export type CommunityChildSelection = Readonly<{
  credential: CommunityCredential;
  accountId: string;
  rootId: string;
  rootRevision: number;
  childId: string;
  evidence?: object;
}>;

type CompleteObservation = Extract<WhatsAppCommunityObservation, { status: 'complete' }>;
type JoinedLink = Omit<CompleteObservation['children'][number]['link'], 'membership'> &
  Readonly<{ membership: 'joined' | 'not_joined' | 'unknown' }>;
type SubjectScope = CommunityDialogLookup['subjectScope'];

export type CurrentCommunityJoinedGrant = Readonly<{
  actorId: string;
  subjectScope: SubjectScope;
  scopeRevision: number | null;
  authorizationRevision: string;
  nativeIdentityFingerprint: string;
  provenance: CompleteObservation['provenance'];
  validUntilMs: number;
  link: JoinedLink;
}>;

/**
 * The owning composition checks the credential's current purpose and scope, capability,
 * joined root and exact child, and the current native runtime epoch. It reads current
 * facts under the supplied fences, with no provider I/O or independent commit.
 */
export abstract class CurrentCommunityJoinedAuthority {
  /** Obtain a bounded pair observation before the caller opens its final transaction. */
  abstract withPrepared<T>(
    selection: CommunityChildSelection,
    signal: AbortSignal,
    work: (target: CommunityChildSelection, subjectLocks: LockPlan) => Promise<T>,
  ): Promise<T | null>;

  abstract current(
    scope: TransactionScope,
    selection: CommunityChildSelection,
  ): Promise<CurrentCommunityJoinedGrant | null>;
}

export function communityRootLock(
  tenantId: string,
  target: Pick<CommunityChildSelection, 'accountId' | 'rootId'>,
): LockKey {
  return {
    rank: 40,
    namespace: 'connections-community-root',
    tenantId,
    resourceId: target.accountId.toLowerCase() + '/' + target.rootId,
    mode: 'shared',
  };
}

const jid = /^[0-9]+(?:-[0-9]+)?@g\.us$/u;
const digest = /^[a-f0-9]{64}$/u;

function validGroup(id: string): boolean {
  return id.length <= 128 && id.endsWith('@g.us') && jid.test(id);
}

export function validCommunityChild(target: CommunityChildSelection): boolean {
  return (
    MessageBoxUuid.safeParse(target.accountId).success &&
    validGroup(target.rootId) &&
    validGroup(target.childId) &&
    target.rootId !== target.childId &&
    Number.isSafeInteger(target.rootRevision) &&
    target.rootRevision >= 0
  );
}

function currentScope(grant: CurrentCommunityJoinedGrant, credential: CommunityCredential) {
  const { kind, subjectId } = grant.subjectScope;
  return (
    kind === credential.kind &&
    grant.scopeRevision === credential.scopeRevision &&
    (kind === 'local_cookie'
      ? grant.scopeRevision === null
      : grant.scopeRevision !== null &&
        Number.isSafeInteger(grant.scopeRevision) &&
        grant.scopeRevision > 0) &&
    (kind !== 'dialog_iframe' || MessageBoxUuid.safeParse(subjectId).success)
  );
}

function live(grant: CurrentCommunityJoinedGrant): boolean {
  return Number.isSafeInteger(grant.validUntilMs) && Date.now() < grant.validUntilMs;
}

function hasProvenance(grant: CurrentCommunityJoinedGrant): boolean {
  const { provenance } = grant;
  return (
    digest.test(grant.nativeIdentityFingerprint) &&
    digest.test(grant.authorizationRevision) &&
    Boolean(provenance.observerId && provenance.runtimeEpoch && provenance.observationId) &&
    Number.isSafeInteger(provenance.observationRevision) &&
    provenance.observationRevision >= 0
  );
}

function matchesGrant(
  grant: CurrentCommunityJoinedGrant,
  target: CommunityChildSelection,
  tenantId: string,
  actorId: string,
): boolean {
  const { link } = grant;
  return (
    grant.actorId === actorId &&
    link.root.account.tenantId === tenantId &&
    link.root.account.accountId === target.accountId &&
    currentScope(grant, target.credential) &&
    link.membership === 'joined' &&
    link.childId === target.childId &&
    link.root.rootId === target.rootId &&
    link.root.rootRevision === target.rootRevision &&
    hasProvenance(grant) &&
    live(grant)
  );
}

type CheckedChildAuthority = Readonly<{
  grant: CurrentCommunityJoinedGrant;
  readPlan: object;
}>;

@Injectable()
export class CommunityChildAuthority {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly access: AccessFacade,
    private readonly plans: AccessReadFacade,
    @Optional() private readonly issuer?: CurrentCommunityJoinedAuthority,
  ) {}

  async admit(
    scope: TransactionScope,
    target: CommunityChildSelection,
  ): Promise<CheckedChildAuthority | null> {
    if (!this.issuer) return null;
    const { actorId, tenantId } = this.transactions.assertActive(
      scope,
      communityRootLock(scope.tenantId, target),
    );
    const context = await this.access.resolveCurrentContext(scope, target.credential);
    const readPlan = await this.plans.create(scope, context);
    const issued = await this.issuer.current(scope, target);
    if (!issued) return null;
    const grant = structuredClone(issued);
    return matchesGrant(grant, target, tenantId, actorId) ? { grant, readPlan } : null;
  }

  async confirm(
    scope: TransactionScope,
    target: CommunityChildSelection,
    checked: CheckedChildAuthority,
  ): Promise<boolean> {
    const current = await this.issuer?.current(scope, target);
    if (!isDeepStrictEqual(checked.grant, current)) return false;
    await this.plans.revalidate(scope, checked.readPlan);
    return live(checked.grant);
  }
}

@Injectable()
export class CommunityChildReads {
  constructor(
    private readonly authority: CommunityChildAuthority,
    private readonly accounts: ConnectionFacade,
    private readonly histories: HistoryAccountsFacade,
    private readonly dialogs: CommunityDialogReader,
  ) {}

  /** Server-side lock planning. Acquire the discovered T30 in a fresh transaction. */
  discoverInScope(
    scope: TransactionScope,
    target: CommunityChildSelection,
  ): Promise<LockKey | null> {
    return this.resolve(scope, target, (lookup) => this.dialogs.discoverSubjectLock(scope, lookup));
  }

  /** Read under the caller's T10/T20/T30/T40 plan and keep the result inside that workflow. */
  findAllowedInScope(
    scope: TransactionScope,
    target: CommunityChildSelection,
  ): Promise<CommunityDialogRead | null> {
    return this.resolve(scope, target, (lookup) => this.dialogs.findAllowed(scope, lookup));
  }

  private async resolve<T>(
    scope: TransactionScope,
    input: CommunityChildSelection,
    read: (lookup: CommunityDialogLookup) => Promise<T | null>,
  ): Promise<T | null> {
    const target = Object.freeze({
      ...input,
      accountId: input.accountId.toLowerCase(),
      credential: Object.freeze({ ...input.credential }),
    });
    if (!validCommunityChild(target)) return null;

    try {
      const checked = await this.authority.admit(scope, target);
      if (!checked || !(await this.currentAccount(scope, checked.grant))) return null;
      const found = await this.readJoined(target, checked.grant, checked.readPlan, read);
      if (!found || !(await this.currentAccount(scope, checked.grant))) return null;
      return (await this.authority.confirm(scope, target, checked)) ? found : null;
    } catch (error) {
      if (error instanceof DomainError && error.code === 'ACCESS_DENIED') return null;
      throw error;
    }
  }

  private async readJoined<T>(
    target: CommunityChildSelection,
    grant: CurrentCommunityJoinedGrant,
    readPlan: object,
    read: (lookup: CommunityDialogLookup) => Promise<T | null>,
  ): Promise<T | null> {
    const lookup = {
      account: grant.link.root.account,
      subjectScope: grant.subjectScope,
      readPlan,
    };
    // An iframe's existing subject must resolve the exact root and still restrict the child.
    if (
      lookup.subjectScope.kind === 'dialog_iframe' &&
      !(await read({ ...lookup, childId: target.rootId }))
    )
      return null;
    return read({ ...lookup, childId: target.childId });
  }

  private async currentAccount(
    scope: TransactionScope,
    grant: CurrentCommunityJoinedGrant,
  ): Promise<boolean> {
    const bound = grant.link.root.account;
    const account = await this.accounts.findCurrent(scope, bound.accountId);
    if (
      !account?.enabled ||
      account.archived ||
      account.provider !== bound.provider ||
      account.nativeConnected !== true ||
      account.accountGeneration !== bound.accountGeneration ||
      account.configVersion !== bound.configVersion ||
      account.resourceRevision !== bound.resourceRevision
    )
      return false;

    const [history] = await this.histories.read(scope, { accountIds: [bound.accountId] });
    return history?.nativeIdentityFingerprint === grant.nativeIdentityFingerprint;
  }
}
