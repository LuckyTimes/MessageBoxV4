import { Injectable } from '@nestjs/common';
import type { MessageBoxDialogCommunityTreeResponse } from '@app/contracts';
import {
  ScopedCommunitySnapshots,
  sameCommunityAccount,
  type StoredSnapshot,
} from '#modules/media';
import { CommunityDialogReader } from '#modules/messaging';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import {
  authorizationRevision,
  CommunityPairCredential,
  CommunityPairOwnership,
  type ScopedCommunityGroup,
} from './community-pair-ownership.js';
import type { CommunityOpenSelection } from './community-open-authority.js';

export type ScopedCommunityTreeInput = Pick<
  CommunityOpenSelection,
  'accountId' | 'sourceSubjectId' | 'credential'
>;
type TreeUnavailable = Exclude<MessageBoxDialogCommunityTreeResponse, { status: 'complete' }>;
export type TreeFailure =
  | { status: Exclude<TreeUnavailable['status'], 'unknown'> }
  | Pick<Extract<TreeUnavailable, { status: 'unknown' }>, 'status' | 'reason'>;

type SelectedTree = Readonly<{
  status: 'ready';
  owner: ScopedCommunityGroup;
  snapshot: StoredSnapshot & Required<Pick<StoredSnapshot, 'provenance'>>;
  currentChild: string | null;
  stamp: string;
}>;

@Injectable()
export class ScopedCommunityTreeOwnership {
  constructor(
    private readonly credentials: CommunityPairCredential,
    private readonly owners: CommunityPairOwnership,
    private readonly snapshots: ScopedCommunitySnapshots,
    private readonly dialogs: CommunityDialogReader,
  ) {}

  resolve(input: ScopedCommunityTreeInput): TrustedTenantBinding | null {
    return this.credentials.resolve(input.credential);
  }

  async capture(
    scope: TransactionScope,
    input: ScopedCommunityTreeInput,
  ): Promise<SelectedTree | TreeFailure> {
    const current = await this.credentials.currentDialog(scope, input.credential);
    if (current?.subjectId !== input.sourceSubjectId) return { status: 'denied' } as const;

    const owner = await this.owners.scopedGroup(scope, input, {
      kind: 'dialog_iframe',
      subjectId: current.subjectId,
    });
    if (!owner) return { status: 'denied' } as const;
    const snapshots = await this.snapshots.forMember(
      scope,
      owner.account.resource,
      owner.source.childId,
    );
    if (!(await this.credentials.current(scope, input.credential))) return { status: 'denied' };
    const lineage = authorizationRevision([
      current.id,
      current.integrationRevision,
      current.mappingRevision,
      current.scopeRevision,
    ]);
    return this.select(snapshots, owner, lineage);
  }

  openable(scope: TransactionScope, selected: SelectedTree): Promise<readonly string[]> {
    const { currentChild, snapshot, owner } = selected;
    const { rootId, rootRevision } = snapshot.root;
    return this.dialogs.projectOpenTargets(scope, {
      account: owner.account.resource,
      readPlan: owner.readPlan,
      sourceSubjectId: owner.source.subjectId,
      peers: currentChild === null ? snapshot.children.map(({ id }) => id) : [rootId],
      rootRevision: currentChild === null ? null : rootRevision,
    });
  }

  private select(
    snapshots: readonly StoredSnapshot[],
    owner: ScopedCommunityGroup,
    lineage: string,
  ): SelectedTree | TreeFailure {
    const { account, source, plan } = owner;
    if (snapshots.length > 1) return { status: 'unknown', reason: 'parent' } as const;
    const [snapshot] = snapshots;
    if (!snapshot?.provenance) return { status: 'unknown', reason: 'snapshot' } as const;
    const isRoot = source.childId === snapshot.root.rootId;
    if (
      !sameCommunityAccount(account.resource, snapshot.root.account) ||
      (isRoot && source.dialogGeneration !== snapshot.root.rootRevision)
    )
      return { status: 'stale' } as const;
    return {
      status: 'ready',
      owner,
      snapshot: { ...snapshot, provenance: snapshot.provenance },
      currentChild: isRoot ? null : source.childId,
      stamp: authorizationRevision([lineage, plan, source, account.revision, snapshot]),
    } as const;
  }
}
