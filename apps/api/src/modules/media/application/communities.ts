import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  buildCommunitySnapshot,
  sameCommunityAccount,
  sameCommunityRoot,
  type CommunityAccountBinding,
  type CommunityChild,
  type CommunityMembership,
  type CommunityMetadataUnavailable,
  type CommunityObservation,
  type CommunityRootBinding,
  type CommunitySnapshot,
} from '../domain/communities.js';

type MetadataTarget = Readonly<{ proof: unknown; accountId: string; rootId: string }>;
type RefreshRequest = MetadataTarget & Readonly<{ operation: 'refresh'; signal: AbortSignal }>;
export type CommunityMetadataRequest =
  (MetadataTarget & Readonly<{ operation: 'read' }>) | RefreshRequest;

export type ExistingCommunityChildRequest = Readonly<{
  operation: 'open_existing';
  proof: unknown;
  accountId: string;
  childId: string;
}>;

type CommunityRequest = CommunityMetadataRequest | ExistingCommunityChildRequest;

type CommunityScope =
  | Readonly<{ kind: 'local_cookie'; revision: null; subjectId: null }>
  | Readonly<{ kind: 'full_iframe'; revision: number; subjectId: null }>
  | Readonly<{ kind: 'dialog_iframe'; revision: number; subjectId: string }>;

export type CommunityActor = Readonly<{
  userId: string;
  role: 'tenant_admin' | 'supervisor' | 'manager';
  authorizationRevision: string;
  scope: CommunityScope;
}>;

type CommunityAccess = Readonly<{ actor: CommunityActor; dialogReadPlan: object }>;
export type CommunityMetadataAccess = CommunityAccess &
  Readonly<{
    root: CommunityRootBinding;
    capability: boolean | null;
    membership: CommunityMembership;
  }>;
export type CommunityChildAccess = CommunityAccess & Readonly<{ account: CommunityAccountBinding }>;

// The workflow runs each callback under a live D13 fence for the requested resources.
// Each check returns immutable, operation-specific owner facts; no caller-supplied grants.
export abstract class CommunityAuthority {
  abstract withScope<T>(
    request: CommunityRequest,
    work: (scope: TransactionScope) => Promise<T>,
  ): Promise<T>;
  abstract metadata(
    scope: TransactionScope,
    request: CommunityMetadataRequest,
  ): Promise<CommunityMetadataAccess | null>;
  abstract child(
    scope: TransactionScope,
    request: ExistingCommunityChildRequest,
  ): Promise<CommunityChildAccess | null>;
}

export abstract class CommunityProvider {
  // The owning adapter verifies native provenance and normalizes expected outages.
  abstract observe(root: CommunityRootBinding, signal: AbortSignal): Promise<CommunityObservation>;
}

type SnapshotPublication = Readonly<{ expectedGeneration: number; snapshot: CommunitySnapshot }>;

export abstract class CommunitySnapshots {
  // Latest complete generation for the stable tenant/account/root key, across revisions.
  abstract latest(
    scope: TransactionScope,
    root: CommunityRootBinding,
  ): Promise<CommunitySnapshot | null>;
  // Compare and replace under the same authority fence. Missing generation is zero.
  abstract publish(scope: TransactionScope, publication: SnapshotPublication): Promise<boolean>;
}

export type CommunityDialog = Readonly<{
  account: CommunityAccountBinding;
  childId: string;
  subjectId: string;
  conversationId: string;
  dialogGeneration: number;
  kind: CommunityChild['kind'] | 'direct';
  archived: boolean;
}>;

type CommunityDialogLookup = Readonly<{
  account: CommunityAccountBinding;
  childIds: readonly string[];
  readPlan: object;
}>;

// The owning read resolves exact identities with current dialog ACL under the supplied scope.
export abstract class CommunityDialogs {
  abstract findAllowed(
    scope: TransactionScope,
    lookup: CommunityDialogLookup,
  ): Promise<readonly CommunityDialog[]>;
}

export type CommunityMetadataResult =
  | CommunityMetadataUnavailable
  | Readonly<{
      status: 'complete';
      account_id: string;
      root: Readonly<{ id: string; title: string | null }>;
      generation: number;
      children: readonly (CommunityChild & { readonly can_open: true })[];
    }>;

export type ExistingCommunityChildResult =
  | Readonly<{ status: 'denied' }>
  | Readonly<{
      status: 'opened';
      subject_id: string;
      conversation_id: string;
      dialog_generation: number;
    }>;

const denied = { status: 'denied' } as const;
const stale = { status: 'stale' } as const;
const providerUnavailable = { status: 'error', reason: 'provider_unavailable' } as const;

function matchesAccount(
  scope: TransactionScope,
  request: CommunityRequest,
  account: CommunityAccountBinding,
): boolean {
  return scope.tenantId === account.tenantId && request.accountId === account.accountId;
}

function sameActor(before: CommunityActor, current: CommunityActor): boolean {
  return (
    before.userId === current.userId &&
    before.role === current.role &&
    before.authorizationRevision === current.authorizationRevision &&
    before.scope.kind === current.scope.kind &&
    before.scope.revision === current.scope.revision &&
    before.scope.subjectId === current.scope.subjectId
  );
}

function blockedMetadata(access: CommunityMetadataAccess): CommunityMetadataUnavailable | null {
  if (access.capability === false) return { status: 'unsupported' };
  if (access.capability !== true || access.root.account.provider !== 'whatsapp')
    return { status: 'unknown', reason: 'capability' };
  if (access.membership === 'unknown') return { status: 'unknown', reason: 'membership' };
  return access.membership === 'joined' ? null : denied;
}

function visibleDialogs(
  account: CommunityAccountBinding,
  scope: CommunityScope,
  dialogs: readonly CommunityDialog[],
): ReadonlyMap<string, CommunityDialog> {
  const byId = new Map<string, CommunityDialog>();
  const ambiguous = new Set<string>();
  for (const dialog of dialogs) {
    if (
      dialog.archived ||
      dialog.kind === 'direct' ||
      !sameCommunityAccount(account, dialog.account)
    )
      continue;
    if (scope.kind === 'dialog_iframe' && scope.subjectId !== dialog.subjectId) continue;
    if (byId.has(dialog.childId)) ambiguous.add(dialog.childId);
    byId.set(dialog.childId, dialog);
  }
  for (const id of ambiguous) byId.delete(id);
  return byId;
}

type RefreshBaseline = Readonly<{
  access: CommunityMetadataAccess;
  snapshot: CommunitySnapshot | null;
}>;

export class CommunityMetadata {
  constructor(
    private readonly authority: CommunityAuthority,
    private readonly snapshots: CommunitySnapshots,
    private readonly dialogs: CommunityDialogs,
    private readonly provider: CommunityProvider,
  ) {}

  execute(request: CommunityMetadataRequest): Promise<CommunityMetadataResult> {
    return request.operation === 'read'
      ? this.authority.withScope(request, (scope) => this.read(scope, request))
      : this.refresh(request);
  }

  private async authorize(scope: TransactionScope, request: CommunityMetadataRequest) {
    const access = await this.authority.metadata(scope, request);
    if (!access || !matchesAccount(scope, request, access.root.account)) return null;
    if (access.root.rootId !== request.rootId || access.actor.scope.kind === 'dialog_iframe')
      return null;
    if (request.operation === 'refresh' && access.actor.role !== 'tenant_admin') return null;
    return access;
  }

  private async check(
    scope: TransactionScope,
    request: CommunityMetadataRequest,
    before?: CommunityMetadataAccess,
  ) {
    const access = await this.authorize(scope, request);
    if (!access) return denied;
    if (
      before &&
      (!sameActor(before.actor, access.actor) || !sameCommunityRoot(before.root, access.root))
    )
      return stale;
    return blockedMetadata(access) ?? ({ status: 'ready', access } as const);
  }

  private async load(scope: TransactionScope, request: CommunityMetadataRequest) {
    const current = await this.check(scope, request);
    if (current.status !== 'ready') return current;
    return { ...current, snapshot: await this.snapshots.latest(scope, current.access.root) };
  }

  private async read(scope: TransactionScope, request: CommunityMetadataRequest) {
    const loaded = await this.load(scope, request);
    if (loaded.status !== 'ready') return loaded;
    const { access, snapshot } = loaded;
    const result = !snapshot
      ? ({ status: 'unknown', reason: 'snapshot' } as const)
      : sameCommunityRoot(snapshot.root, access.root)
        ? await this.project(scope, access, snapshot)
        : stale;
    const current = await this.check(scope, request, access);
    return current.status === 'ready' ? result : current;
  }

  private async refresh(request: RefreshRequest): Promise<CommunityMetadataResult> {
    const before = await this.authority.withScope(request, async (scope) => {
      const loaded = await this.load(scope, request);
      if (loaded.status !== 'ready') return loaded;
      const current = await this.check(scope, request, loaded.access);
      return current.status === 'ready' ? loaded : current;
    });
    if (before.status !== 'ready') return before;
    if (request.signal.aborted) return providerUnavailable;

    const observed = await this.provider.observe(before.access.root, request.signal);
    return this.authority.withScope(request, (scope) =>
      this.finishRefresh(scope, request, before, observed),
    );
  }

  private async finishRefresh(
    scope: TransactionScope,
    request: RefreshRequest,
    before: RefreshBaseline,
    observation: CommunityObservation,
  ): Promise<CommunityMetadataResult> {
    const current = await this.check(scope, request, before.access);
    if (current.status !== 'ready') return current;
    const { access } = current;
    const expectedGeneration = before.snapshot?.generation ?? 0;
    const result = request.signal.aborted
      ? providerUnavailable
      : buildCommunitySnapshot(access.root, expectedGeneration + 1, observation);
    if (result.status !== 'complete') return result;
    const projected = await this.project(scope, access, result.snapshot);
    const fresh = await this.check(scope, request, access);
    if (fresh.status !== 'ready') return fresh;
    if (request.signal.aborted) return providerUnavailable;

    const publication = { expectedGeneration, snapshot: result.snapshot };
    return (await this.snapshots.publish(scope, publication)) ? projected : stale;
  }

  private async project(
    scope: TransactionScope,
    access: CommunityMetadataAccess,
    snapshot: CommunitySnapshot,
  ): Promise<CommunityMetadataResult> {
    const { account, rootId } = access.root;
    const children = snapshot.children;
    const dialogs =
      children.length === 0
        ? []
        : await this.dialogs.findAllowed(scope, {
            account,
            childIds: children.map((child) => child.id),
            readPlan: access.dialogReadPlan,
          });
    const visible = visibleDialogs(account, access.actor.scope, dialogs);
    return {
      status: 'complete',
      account_id: account.accountId,
      root: { id: rootId, title: snapshot.title },
      generation: snapshot.generation,
      children: children
        .filter((child) => visible.get(child.id)?.kind === child.kind)
        .map((child) => ({ ...child, can_open: true })),
    };
  }
}

export class OpenExistingCommunityChild {
  constructor(
    private readonly authority: CommunityAuthority,
    private readonly dialogs: CommunityDialogs,
  ) {}

  execute(request: ExistingCommunityChildRequest): Promise<ExistingCommunityChildResult> {
    return this.authority.withScope(request, async (scope) => {
      const access = await this.authority.child(scope, request);
      if (!access || !matchesAccount(scope, request, access.account)) return denied;
      if (access.account.provider !== 'whatsapp') return denied;

      const found = await this.dialogs.findAllowed(scope, {
        account: access.account,
        childIds: [request.childId],
        readPlan: access.dialogReadPlan,
      });
      const dialog = visibleDialogs(access.account, access.actor.scope, found).get(request.childId);
      if (!dialog) return denied;

      const current = await this.authority.child(scope, request);
      if (!current || !sameActor(access.actor, current.actor)) return denied;
      if (!sameCommunityAccount(access.account, current.account)) return denied;

      return {
        status: 'opened',
        subject_id: dialog.subjectId,
        conversation_id: dialog.conversationId,
        dialog_generation: dialog.dialogGeneration,
      };
    });
  }
}
