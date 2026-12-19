import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { AccessFacade, AccessReadFacade, type CheckedAccessReadPlan } from '#modules/access';
import { WhatsAppCommunityObservationFacade } from '#modules/connections';
import { LocalAuthenticationFacade } from '#modules/identity';
import { CabinetSsoFacade, DialogEmbedFacade, type DialogState } from '#modules/integrations';
import {
  CommunityDialogReader,
  type CommunityDialogLookup,
  type CommunityDialogRead,
  type CommunityOpenTarget,
} from '#modules/messaging';
import type {
  LockPlan,
  TransactionScope,
  TrustedTenantBinding,
} from '#platform/database/transaction-scope';
import type { CommunityChildSelection } from './community-child-reads.js';

type PairAccount = NonNullable<
  Awaited<ReturnType<WhatsAppCommunityObservationFacade['captureJoinedPairAccount']>>
>;
type SubjectScope = CommunityDialogLookup['subjectScope'];
type Credential = CommunityChildSelection['credential'];

@Injectable()
export class CommunityPairCredential {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  constructor(
    private readonly identity: LocalAuthenticationFacade,
    private readonly dialog: DialogEmbedFacade,
  ) {}

  resolve(credential: Credential): TrustedTenantBinding | null {
    if (credential.kind === 'local_cookie') return this.identity.resolve(credential.proof);
    if (credential.kind === 'full_iframe')
      return this.cabinet?.resolve(credential.proof) ?? null;
    return this.dialog.resolve(credential.proof);
  }

  async current(scope: TransactionScope, credential: Credential): Promise<SubjectScope | null> {
    if (credential.kind === 'local_cookie') return { kind: 'local_cookie', subjectId: null };
    if (credential.kind === 'full_iframe') {
      const current = await this.cabinet?.requireSession(scope, credential.proof);
      return current && credential.scopeRevision === 1
        ? { kind: 'full_iframe', subjectId: null }
        : null;
    }
    const state = await this.currentDialog(scope, credential);
    return state ? { kind: 'dialog_iframe', subjectId: state.subjectId } : null;
  }

  async currentDialog(
    scope: TransactionScope,
    credential: Credential,
  ): Promise<DialogState | null> {
    if (credential.kind !== 'dialog_iframe') return null;
    const state = await this.dialog.current(scope, credential.proof);
    return state.consumed && !state.revoked && state.scopeRevision === credential.scopeRevision
      ? state
      : null;
  }
}

export type CommunityPairOwner = Readonly<{
  account: PairAccount;
  subjectScope: SubjectScope;
  readPlan: object;
  revision: string;
}>;

export function authorizationRevision(facts: readonly unknown[]): string {
  const serialized = JSON.stringify(facts, (_name: string, value: unknown) =>
    typeof value === 'bigint' ? value.toString() : value,
  );
  return createHash('sha256').update(serialized).digest('hex');
}

export type ScopedCommunityGroup = Readonly<{
  account: PairAccount;
  source: CommunityDialogRead;
  readPlan: object;
  plan: CheckedAccessReadPlan;
}>;

@Injectable()
export class CommunityPairOwnership {
  constructor(
    private readonly access: AccessFacade,
    private readonly plans: AccessReadFacade,
    private readonly observations: WhatsAppCommunityObservationFacade,
    private readonly dialogs: CommunityDialogReader,
  ) {}

  async scopedGroup(
    scope: TransactionScope,
    input: Pick<CommunityChildSelection, 'accountId' | 'credential'>,
    subjectScope: Extract<SubjectScope, { kind: 'dialog_iframe' }>,
  ): Promise<ScopedCommunityGroup | null> {
    const context = await this.access.resolveCurrentContext(scope, input.credential);
    const readPlan = await this.plans.create(scope, context);
    const account = await this.observations.captureJoinedPairAccount(scope, input.accountId);
    if (!account) return null;
    const source = await this.dialogs.findScopedGroup(scope, {
      account: account.resource,
      readPlan,
      subjectScope,
    });
    if (!source) return null;
    const plan = await this.plans.revalidate(scope, readPlan);
    return { account, source, readPlan, plan };
  }

  async discover(
    scope: TransactionScope,
    input: CommunityChildSelection,
    subjectScope: SubjectScope,
  ): Promise<LockPlan | null> {
    const current = await this.lookup(scope, input, subjectScope);
    if (!current) return null;
    const root = await this.dialogs.discoverSubjectLock(scope, current.root);
    if (!root) return null;
    const child = await this.dialogs.discoverSubjectLock(scope, current.child);
    if (!child) return null;
    return Object.freeze(
      root.resourceId === child.resourceId
        ? [root]
        : [root, child].sort((a, b) => a.resourceId.localeCompare(b.resourceId)),
    );
  }

  async capture(
    scope: TransactionScope,
    input: CommunityChildSelection,
    subjectScope: SubjectScope,
  ): Promise<CommunityPairOwner | null> {
    const current = await this.lookup(scope, input, subjectScope);
    if (!current) return null;
    const root = await this.dialogs.findAllowed(scope, current.root);
    if (root?.dialogGeneration !== input.rootRevision) return null;
    const child = await this.dialogs.findAllowed(scope, current.child);
    if (!child) return null;
    const plan = await this.plans.revalidate(scope, current.root.readPlan);
    return Object.freeze({
      account: current.account,
      subjectScope,
      readPlan: current.root.readPlan,
      revision: authorizationRevision([
        subjectScope,
        input.credential.scopeRevision,
        plan,
        current.account.revision,
        root,
        child,
      ]),
    });
  }

  async captureOpenSource(
    scope: TransactionScope,
    input: CommunityChildSelection,
    subjectScope: Extract<SubjectScope, { kind: 'dialog_iframe' }>,
    intent?: 'create_unassigned',
  ): Promise<Readonly<{
    account: PairAccount;
    revision: string;
    target: CommunityOpenTarget;
  }> | null> {
    const current = await this.lookup(scope, input, subjectScope);
    if (!current) return null;
    // Both lookups are confined to the bearer subject. Only the proven counterpart may leave it.
    const root = await this.dialogs.findAllowed(scope, current.root);
    if (root && root.dialogGeneration !== input.rootRevision) return null;
    const source = root ?? (await this.dialogs.findAllowed(scope, current.child));
    if (!source) return null;
    if (intent === 'create_unassigned') {
      if (!root) return null;
      const grant = await this.access.authorizeAdministration(scope, current.context, {
        operation: 'community_create_unassigned',
        targetUserIds: [],
      });
      await this.access.revalidateAdministration(scope, grant);
    }
    const destination = root
      ? ({ kind: 'child', peerId: input.childId } as const)
      : ({ kind: 'root', peerId: input.rootId, generation: input.rootRevision } as const);
    const {
      account,
      root: { readPlan },
    } = current;
    const plan = await this.plans.revalidate(scope, readPlan);
    return {
      account,
      revision: authorizationRevision([
        subjectScope,
        input.credential.scopeRevision,
        plan,
        account.revision,
        source,
        destination,
      ]),
      target: {
        account: account.resource,
        sourceSubjectId: subjectScope.subjectId,
        readPlan,
        destination,
      },
    };
  }

  private async lookup(
    scope: TransactionScope,
    input: CommunityChildSelection,
    subjectScope: SubjectScope,
  ) {
    const context = await this.access.resolveCurrentContext(scope, input.credential);
    const readPlan = await this.plans.create(scope, context);
    const account = await this.observations.captureJoinedPairAccount(scope, input.accountId);
    if (!account) return null;
    const common = { account: account.resource, readPlan, subjectScope };
    return {
      account,
      context,
      root: { ...common, childId: input.rootId },
      child: { ...common, childId: input.childId },
    };
  }
}
