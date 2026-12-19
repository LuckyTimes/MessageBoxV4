import {
  accountMatches,
  communityPeerId,
  communityPeerKind,
  hasSubjectLock,
  matchesState,
  subjectLock,
  validLookup,
} from './community-dialog-binding.js';
import { isDeepStrictEqual } from 'node:util';
import { Injectable } from '@nestjs/common';
import { AccessReadFacade, type CheckedAccessReadPlan } from '#modules/access';
import { ConnectionFacade } from '#modules/connections';
import { DomainError } from '#shared/domain/domain-error';
import type { LockKey, LockMode, TransactionScope } from '#platform/database/transaction-scope';
import { SessionResourceUnavailableError, SessionStateReader } from './session-state.facade.js';

type CommunityAccount = Readonly<{
  tenantId: string;
  accountId: string;
  provider: 'whatsapp' | 'telegram' | 'max';
  accountGeneration: number;
  configVersion: number;
  resourceRevision: number;
}>;

// The workflow verifies the current purpose and scope revision before calling Messaging.
type CommunitySubjectScope =
  | Readonly<{ kind: 'local_cookie' | 'full_iframe'; subjectId: null }>
  | Readonly<{ kind: 'dialog_iframe'; subjectId: string }>;

export type CommunityDialogLookup = Readonly<{
  account: CommunityAccount;
  childId: string;
  readPlan: unknown;
  subjectScope: CommunitySubjectScope;
}>;
type ScopedCommunityLookup = Omit<CommunityDialogLookup, 'childId' | 'subjectScope'> &
  Readonly<{ subjectScope: Extract<CommunitySubjectScope, { kind: 'dialog_iframe' }> }>;

export type CommunityOpenTarget = Readonly<{
  account: CommunityAccount;
  sourceSubjectId: string;
  destination: Readonly<
    { kind: 'child'; peerId: string } | { kind: 'root'; peerId: string; generation: number }
  >;
  readPlan: object;
}>;

export interface CommunityOpenTargetAuthority {
  authorizeOpenTarget(
    scope: TransactionScope,
    evidence: object,
    intent?: 'create_unassigned',
  ): Promise<CommunityOpenTarget | null>;
}

export type CommunityOpenProjection = Pick<
  CommunityOpenTarget,
  'account' | 'readPlan' | 'sourceSubjectId'
> &
  Readonly<{ peers: readonly string[]; rootRevision: number | null }>;

export type CommunityLookup = CommunityDialogLookup | CommunityOpenTarget;

export { communityPeerId, communityPeerKind } from './community-dialog-binding.js';

export type CommunityDialogRead = Readonly<{
  account: CommunityAccount;
  childId: string;
  subjectId: string;
  conversationId: string;
  dialogGeneration: number;
  kind: 'group' | 'channel';
  archived: false;
}>;

/** Only the registered workflow can authorize an exact target outside the current subject. */
export abstract class CommunityDialogReader {
  abstract findScopedGroup(
    scope: TransactionScope,
    input: ScopedCommunityLookup,
  ): Promise<CommunityDialogRead | null>;
  abstract projectOpenTargets(
    scope: TransactionScope,
    input: CommunityOpenProjection,
  ): Promise<readonly string[]>;
  abstract registerOpenTargetAuthority(authority: CommunityOpenTargetAuthority): void;
  abstract discoverOpenTargetLock(
    scope: TransactionScope,
    evidence: object,
  ): Promise<LockKey | null>;
  abstract findOpenTarget(
    scope: TransactionScope,
    evidence: object,
  ): Promise<CommunityDialogRead | null>;

  abstract openTarget(
    scope: TransactionScope,
    evidence: object,
  ): Promise<CommunityDialogRead | null>;

  /** Use this key only to plan T30 for a fresh scope and Access plan. */
  abstract discoverSubjectLock(
    scope: TransactionScope,
    lookup: CommunityDialogLookup,
  ): Promise<LockKey | null>;

  /** Requires T10, account T20 and the matching subject T30 in the given scope. */
  abstract findAllowed(
    scope: TransactionScope,
    lookup: CommunityDialogLookup,
  ): Promise<CommunityDialogRead | null>;
}

export type CommunityDialogCandidate = Readonly<{
  subjectId: string;
  conversationId: string;
  generation: number;
  version: number;
  assignmentVersion: number;
}>;

export abstract class CommunityDialogQuery {
  abstract findScopedGroupId(
    scope: TransactionScope,
    input: ScopedCommunityLookup,
    facts: CheckedAccessReadPlan,
  ): Promise<string | null>;
  abstract findOpenPeers(
    scope: TransactionScope,
    input: CommunityOpenProjection,
    facts: CheckedAccessReadPlan,
  ): Promise<readonly string[]>;
  abstract newSubjectId(input: CommunityOpenTarget): string;
  abstract createUnassigned(scope: TransactionScope, input: CommunityOpenTarget): Promise<boolean>;
  abstract find(
    scope: TransactionScope,
    input: CommunityLookup,
    facts: CheckedAccessReadPlan,
  ): Promise<CommunityDialogCandidate | undefined>;
}

function capture(input: CommunityDialogLookup): CommunityDialogLookup {
  const { tenantId, accountId, provider, accountGeneration, configVersion, resourceRevision } =
    input.account;
  return {
    account: Object.freeze({
      tenantId,
      accountId,
      provider,
      accountGeneration,
      configVersion,
      resourceRevision,
    }),
    childId: input.childId,
    readPlan: input.readPlan,
    subjectScope: { ...input.subjectScope },
  };
}

@Injectable()
export class CurrentCommunityDialogReader extends CommunityDialogReader {
  private openAuthority?: CommunityOpenTargetAuthority;

  constructor(
    private readonly access: AccessReadFacade,
    private readonly accounts: ConnectionFacade,
    private readonly states: SessionStateReader,
    private readonly dialogs: CommunityDialogQuery,
  ) {
    super();
  }

  async findScopedGroup(
    scope: TransactionScope,
    input: ScopedCommunityLookup,
  ): Promise<CommunityDialogRead | null> {
    const { subjectId } = input.subjectScope;
    if (!hasSubjectLock(scope, subjectId, 'shared')) return null;
    const before = await this.access.revalidate(scope, input.readPlan);
    if (before.tenantId !== scope.tenantId || input.account.tenantId !== scope.tenantId)
      return null;
    if (!before.isTenantAdmin && !before.permittedAccountIds.includes(input.account.accountId))
      return null;

    const childId = await this.dialogs.findScopedGroupId(scope, input, before);
    if (!childId) return null;
    const dialog = await this.findAllowed(scope, { ...input, childId });
    const after = await this.access.revalidate(scope, input.readPlan);
    return dialog?.subjectId === subjectId && isDeepStrictEqual(before, after) ? dialog : null;
  }

  async projectOpenTargets(
    scope: TransactionScope,
    input: CommunityOpenProjection,
  ): Promise<readonly string[]> {
    const before = await this.authority(scope, input);
    if (!before || input.peers.length === 0) return [];
    const peers = await this.dialogs.findOpenPeers(scope, input, before);
    const current = await this.authority(scope, input);
    return isDeepStrictEqual(before, current) ? peers : [];
  }

  registerOpenTargetAuthority(authority: CommunityOpenTargetAuthority): void {
    if (this.openAuthority) throw new Error('Community open authority already registered.');
    this.openAuthority = authority;
  }

  async discoverOpenTargetLock(scope: TransactionScope, evidence: object): Promise<LockKey | null> {
    const input = await this.openAuthority?.authorizeOpenTarget(scope, evidence);
    return input ? this.discover(scope, input) : null;
  }

  async findOpenTarget(
    scope: TransactionScope,
    evidence: object,
  ): Promise<CommunityDialogRead | null> {
    const input = await this.openAuthority?.authorizeOpenTarget(scope, evidence);
    if (!input) return null;
    const candidate = await this.find(scope, input, 'exclusive');
    if (!candidate || !(await this.openAuthority?.authorizeOpenTarget(scope, evidence)))
      return null;
    return candidate;
  }

  async openTarget(scope: TransactionScope, evidence: object): Promise<CommunityDialogRead | null> {
    const existing = await this.findOpenTarget(scope, evidence);
    if (existing) return existing;
    const input = await this.openAuthority?.authorizeOpenTarget(
      scope,
      evidence,
      'create_unassigned',
    );
    if (input?.destination.kind !== 'child' || !validLookup(scope, input)) return null;
    if (!hasSubjectLock(scope, this.dialogs.newSubjectId(input), 'exclusive')) return null;
    if (!(await this.dialogs.createUnassigned(scope, input))) return null;

    // A failed post-write check must abort the creation even if the caller accepts an empty result.
    const created = await this.findOpenTarget(scope, evidence);
    if (!created) throw new SessionResourceUnavailableError();
    return created;
  }

  discoverSubjectLock(
    scope: TransactionScope,
    lookup: CommunityDialogLookup,
  ): Promise<LockKey | null> {
    return this.discover(scope, capture(lookup));
  }

  findAllowed(
    scope: TransactionScope,
    lookup: CommunityDialogLookup,
  ): Promise<CommunityDialogRead | null> {
    return this.find(scope, capture(lookup), 'shared');
  }

  private async discover(scope: TransactionScope, input: CommunityLookup): Promise<LockKey | null> {
    if (!validLookup(scope, input)) return null;
    const before = await this.authority(scope, input);
    if (!before) return null;
    const candidate = await this.dialogs.find(scope, input, before);
    const current = await this.authority(scope, input);
    if (!current || !isDeepStrictEqual(before, current)) return null;
    if (candidate) return subjectLock(scope.tenantId, candidate.subjectId);
    return 'destination' in input && input.destination.kind === 'child'
      ? subjectLock(scope.tenantId, this.dialogs.newSubjectId(input))
      : null;
  }

  private async find(
    scope: TransactionScope,
    input: CommunityLookup,
    mode: LockMode,
  ): Promise<CommunityDialogRead | null> {
    if (!validLookup(scope, input)) return null;
    const before = await this.authority(scope, input);
    if (!before) return null;
    const candidate = await this.dialogs.find(scope, input, before);
    if (!candidate || !hasSubjectLock(scope, candidate.subjectId, mode)) return null;

    try {
      const confirmed = await this.confirm(scope, input, candidate, before);
      if (!confirmed) return null;
      return Object.freeze({
        account: input.account,
        childId: communityPeerId(input),
        subjectId: candidate.subjectId,
        conversationId: candidate.conversationId,
        dialogGeneration: candidate.generation,
        kind: communityPeerKind(communityPeerId(input)),
        archived: false,
      });
    } catch (error) {
      if (error instanceof DomainError && error.code === 'ACCESS_DENIED') return null;
      throw error;
    }
  }

  private async confirm(
    scope: TransactionScope,
    input: CommunityLookup,
    candidate: CommunityDialogCandidate,
    before: CheckedAccessReadPlan,
  ): Promise<boolean> {
    const state = await this.states.find(scope, input.readPlan, candidate.subjectId);
    if (!matchesState(candidate, state)) return false;
    const result = await this.dialogs.find(scope, input, before);
    const current = await this.authority(scope, input);
    return (
      result?.conversationId === candidate.conversationId &&
      matchesState(result, state) &&
      current !== null &&
      isDeepStrictEqual(before, current)
    );
  }

  private async authority(
    scope: TransactionScope,
    input: Pick<CommunityLookup, 'account' | 'readPlan'>,
  ): Promise<CheckedAccessReadPlan | null> {
    try {
      const account = await this.accounts.findCurrent(scope, input.account.accountId);
      const facts = await this.access.revalidate(scope, input.readPlan);
      return facts.tenantId === scope.tenantId && accountMatches(input.account, account)
        ? facts
        : null;
    } catch (error) {
      if (error instanceof DomainError && error.code === 'ACCESS_DENIED') return null;
      throw error;
    }
  }
}
