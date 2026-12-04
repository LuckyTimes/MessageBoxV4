import { isDeepStrictEqual } from 'node:util';
import type { WhatsAppCommunityObservation } from '#modules/connections';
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

type AccountTarget = Readonly<{ proof: unknown; accountId: string }>;
type MetadataTarget = AccountTarget & Readonly<{ rootId: string }>;
type RefreshRequest = MetadataTarget & Readonly<{ operation: 'refresh'; signal: AbortSignal }>;
export type CommunityMetadataRequest =
  (MetadataTarget & Readonly<{ operation: 'read' }>) | RefreshRequest;

export type ExistingCommunityChildRequest = AccountTarget &
  Readonly<{ operation: 'open_existing'; childId: string }>;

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
    // Current owner-verified epoch of the selected runtime, independent of the proposed tree.
    runtimeEpoch?: string;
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

type StockTree = Extract<WhatsAppCommunityObservation, { status: 'complete' }>;
type ProviderTree = CommunityObservation | StockTree;
type NativeSource = Pick<StockTree['provenance'], 'runtimeEpoch' | 'observationRevision'>;
export type StoredSnapshot = CommunitySnapshot & Readonly<{ provenance?: NativeSource }>;

export abstract class CommunityProvider {
  // The owning adapter verifies native provenance and normalizes expected outages.
  abstract observe(root: CommunityRootBinding, signal: AbortSignal): Promise<ProviderTree>;
}

type SnapshotPublication = Readonly<{ expectedGeneration: number; snapshot: StoredSnapshot }>;

export abstract class CommunitySnapshots {
  // Latest complete generation for the stable tenant/account/root key, across revisions.
  abstract latest(
    scope: TransactionScope,
    root: CommunityRootBinding,
  ): Promise<StoredSnapshot | null>;
  // True also covers an identical verified replay. latest() then holds the committed generation in this scope.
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

function blockedMetadata(access: CommunityMetadataAccess): CommunityMetadataUnavailable | null {
  if (access.capability === false) return { status: 'unsupported' };
  if (access.capability !== true || access.root.account.provider !== 'whatsapp')
    return { status: 'unknown', reason: 'capability' };
  if (access.membership === 'unknown') return { status: 'unknown', reason: 'membership' };
  return access.membership === 'joined' ? null : denied;
}

function confirmedTree(access: CommunityMetadataAccess, next: number, observation: ProviderTree) {
  if (!('provenance' in observation)) {
    if (observation.status === 'complete' && access.runtimeEpoch !== undefined) return stale;
    return buildCommunitySnapshot(access.root, next, observation);
  }
  if (
    observation.provenance.runtimeEpoch !== access.runtimeEpoch ||
    observation.authorizationRevision !== access.actor.authorizationRevision
  )
    return stale;
  const result = buildCommunitySnapshot(
    access.root,
    Math.min(next, Number.MAX_SAFE_INTEGER),
    observation,
  );
  return result.status === 'complete'
    ? { ...result, snapshot: { ...result.snapshot, provenance: observation.provenance } }
    : result;
}

function visibleDialogs(
  account: CommunityAccountBinding,
  scope: CommunityScope,
  dialogs: readonly CommunityDialog[],
): ReadonlyMap<string, CommunityDialog> {
  const byId = new Map<string, CommunityDialog>();
  const ambiguous = new Set<string>();
  for (const dialog of dialogs) {
    if (dialog.archived || dialog.kind === 'direct') continue;
    if (!sameCommunityAccount(account, dialog.account)) continue;
    if (scope.kind === 'dialog_iframe' && scope.subjectId !== dialog.subjectId) continue;
    if (byId.has(dialog.childId)) ambiguous.add(dialog.childId);
    byId.set(dialog.childId, dialog);
  }
  for (const id of ambiguous) byId.delete(id);
  return byId;
}

type RefreshBaseline = Readonly<{ access: CommunityMetadataAccess; generation: number }>;

export class CommunityMetadata {
  constructor(
    private readonly authority: CommunityAuthority,
    private readonly snapshots: CommunitySnapshots,
    private readonly dialogs: CommunityDialogs,
    private readonly provider: CommunityProvider,
  ) {}

  async execute(request: CommunityMetadataRequest): Promise<CommunityMetadataResult> {
    const initial = await this.authority.withScope(request, async (scope) => {
      const current = await this.check(scope, request);
      if (current.status !== 'ready') return current;
      const { access } = current;
      const snapshot = await this.snapshots.latest(scope, access.root);
      const result =
        request.operation === 'refresh'
          ? { ...current, generation: snapshot?.generation ?? 0, request }
          : await this.cached(scope, access, snapshot);
      const fresh = await this.check(scope, request, access);
      return fresh.status === 'ready' ? result : fresh;
    });
    if (initial.status !== 'ready') return initial;
    const refresh = initial.request;
    if (refresh.signal.aborted) return providerUnavailable;
    const observation = await this.provider.observe(initial.access.root, refresh.signal);
    return this.authority.withScope(refresh, (scope) =>
      this.finishRefresh(scope, refresh, initial, observation),
    );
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
      (!isDeepStrictEqual(before.actor, access.actor) ||
        !sameCommunityRoot(before.root, access.root) ||
        before.runtimeEpoch !== access.runtimeEpoch)
    )
      return stale;
    return blockedMetadata(access) ?? ({ status: 'ready', access } as const);
  }

  private cached(
    scope: TransactionScope,
    access: CommunityMetadataAccess,
    snapshot: StoredSnapshot | null,
  ) {
    if (!snapshot) return { status: 'unknown', reason: 'snapshot' } as const;
    if (snapshot.provenance && snapshot.provenance.runtimeEpoch !== access.runtimeEpoch)
      return stale;
    return sameCommunityRoot(snapshot.root, access.root)
      ? this.project(scope, access, snapshot)
      : stale;
  }

  private async finishRefresh(
    scope: TransactionScope,
    request: RefreshRequest,
    before: RefreshBaseline,
    observation: ProviderTree,
  ): Promise<CommunityMetadataResult> {
    const current = await this.check(scope, request, before.access);
    if (current.status !== 'ready') return current;
    const { access } = current;
    const expectedGeneration = before.generation;
    const result = request.signal.aborted
      ? providerUnavailable
      : confirmedTree(access, expectedGeneration + 1, observation);
    if (result.status !== 'complete') return result;
    const snapshot: StoredSnapshot = result.snapshot;
    const projected = await this.project(scope, access, snapshot);
    const fresh = await this.check(scope, request, access);
    if (fresh.status !== 'ready') return fresh;
    if (request.signal.aborted) return providerUnavailable;

    if (!(await this.snapshots.publish(scope, { expectedGeneration, snapshot }))) return stale;
    if (!snapshot.provenance) return projected;
    const stored = await this.snapshots.latest(scope, access.root);
    return stored ? { ...projected, generation: stored.generation } : stale;
  }

  private async project(
    scope: TransactionScope,
    access: CommunityMetadataAccess,
    snapshot: CommunitySnapshot,
  ): Promise<Extract<CommunityMetadataResult, { status: 'complete' }>> {
    const { account, rootId } = access.root;
    const childIds = snapshot.children.map((child) => child.id);
    const lookup = { account, childIds, readPlan: access.dialogReadPlan };
    const dialogs = childIds.length ? await this.dialogs.findAllowed(scope, lookup) : [];
    const visible = visibleDialogs(account, access.actor.scope, dialogs);
    return {
      status: 'complete',
      account_id: account.accountId,
      root: { id: rootId, title: snapshot.title },
      generation: snapshot.generation,
      children: snapshot.children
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
      if (!current || !isDeepStrictEqual(access.actor, current.actor)) return denied;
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
