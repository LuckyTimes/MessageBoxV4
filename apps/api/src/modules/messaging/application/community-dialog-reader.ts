import { Injectable } from '@nestjs/common';
import { MessageBoxUuid } from '@app/contracts';
import { AccessReadFacade, type CheckedAccessReadPlan } from '#modules/access';
import { ConnectionFacade, type ProviderAccount } from '#modules/connections';
import { DomainError } from '#shared/domain/domain-error';
import type { LockKey, LockMode, TransactionScope } from '#platform/database/transaction-scope';
import { SessionStateReader, type SessionState } from './session-state.facade.js';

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
export type CommunityOpenTarget = Readonly<{
  account: CommunityAccount;
  sourceSubjectId: string;
  childId: string;
  readPlan: object;
}>;

export interface CommunityOpenTargetAuthority {
  authorizeOpenTarget(
    scope: TransactionScope,
    evidence: object,
  ): Promise<CommunityOpenTarget | null>;
}

type CommunityLookup = CommunityDialogLookup | CommunityOpenTarget;

export type CommunityDialogRead = Readonly<{
  account: CommunityAccount;
  childId: string;
  subjectId: string;
  conversationId: string;
  dialogGeneration: number;
  kind: 'group';
  archived: false;
}>;

/** Internal projection for an existing child. The workflow owns live root/joined authority. */
export abstract class CommunityDialogReader {
  abstract registerOpenTargetAuthority(authority: CommunityOpenTargetAuthority): void;
  abstract discoverOpenTargetLock(
    scope: TransactionScope,
    evidence: object,
  ): Promise<LockKey | null>;
  abstract findOpenTarget(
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

function validLookup(scope: TransactionScope, input: CommunityLookup): boolean {
  return (
    input.account.tenantId === scope.tenantId &&
    input.account.provider === 'whatsapp' &&
    MessageBoxUuid.safeParse(input.account.accountId).success &&
    input.childId.length <= 128 &&
    input.childId.endsWith('@g.us') &&
    /^[0-9]+(?:-[0-9]+)?@g\.us$/u.test(input.childId) &&
    ('sourceSubjectId' in input
      ? MessageBoxUuid.safeParse(input.sourceSubjectId).success
      : input.subjectScope.kind !== 'dialog_iframe' ||
        MessageBoxUuid.safeParse(input.subjectScope.subjectId).success)
  );
}

function accountMatches(
  expected: CommunityDialogLookup['account'],
  current: ProviderAccount | null,
): boolean {
  return (
    current?.id === expected.accountId &&
    current.tenantId === expected.tenantId &&
    current.provider === expected.provider &&
    !current.archived &&
    current.configVersion === expected.configVersion &&
    current.resourceRevision === expected.resourceRevision &&
    current.accountGeneration === expected.accountGeneration
  );
}

function sameAuthority(before: CheckedAccessReadPlan, current: CheckedAccessReadPlan): boolean {
  return (
    before.actorUserId === current.actorUserId &&
    before.isTenantAdmin === current.isTenantAdmin &&
    before.lifecycleRevision === current.lifecycleRevision &&
    before.authRevision === current.authRevision &&
    before.membershipRevision === current.membershipRevision &&
    before.credentialRevision === current.credentialRevision &&
    before.accessRevision === current.accessRevision &&
    before.configVersion === current.configVersion
  );
}

function subjectLock(tenantId: string, subjectId: string): LockKey {
  return {
    rank: 30,
    namespace: 'messaging-subject',
    tenantId,
    resourceId: subjectId,
    mode: 'shared',
  };
}

function matchesState(candidate: CommunityDialogCandidate, state: SessionState | null): boolean {
  return (
    state?.subject_id === candidate.subjectId &&
    state.dialog_generation === candidate.generation &&
    state.subject_version === candidate.version &&
    state.assignment_version === candidate.assignmentVersion
  );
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
    if (!candidate || !current || !sameAuthority(before, current)) return null;
    return Object.freeze(subjectLock(scope.tenantId, candidate.subjectId));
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
    if (!candidate || !this.hasSubjectLock(scope, candidate.subjectId, mode)) return null;

    try {
      const confirmed = await this.confirm(scope, input, candidate, before);
      if (!confirmed) return null;
      return Object.freeze({
        account: input.account,
        childId: input.childId,
        subjectId: candidate.subjectId,
        conversationId: candidate.conversationId,
        dialogGeneration: candidate.generation,
        kind: 'group',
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
      sameAuthority(before, current)
    );
  }

  private hasSubjectLock(scope: TransactionScope, id: string, mode: LockMode): boolean {
    return scope.locks.some(
      (lock) =>
        lock.rank === 30 &&
        lock.namespace === 'messaging-subject' &&
        lock.tenantId === scope.tenantId &&
        lock.resourceId === id &&
        (mode === 'shared' || lock.mode === 'exclusive'),
    );
  }

  private async authority(
    scope: TransactionScope,
    input: CommunityLookup,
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
