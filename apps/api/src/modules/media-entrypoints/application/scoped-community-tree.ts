import { createHmac, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type {
  MessageBoxDialogCommunityOpenRequest,
  MessageBoxDialogCommunityTreeResponse,
} from '@app/contracts';
import { isWhatsAppCommunityId, type WhatsAppCommunityObservation } from '#modules/connections';
import { AppConfig } from '#platform/config/app-config';
import { TransactionRunner, TransactionBusyError } from '#platform/database/transaction-runner';
import type { LockPlan, TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import type { CommunityOpenSelection, PreparedCommunityOpen } from './community-open-authority.js';
import { communityRootLock } from './community-child-reads.js';
import {
  ScopedCommunityTreeOwnership,
  type ScopedCommunityTreeInput,
  type TreeFailure,
} from './scoped-community-tree-ownership.js';

type TreeState = Awaited<ReturnType<ScopedCommunityTreeOwnership['capture']>>;
type Tree = Extract<TreeState, { status: 'ready' }>;
type TreeProjection = Extract<MessageBoxDialogCommunityTreeResponse, { status: 'complete' }>;
type RootObservation = Extract<WhatsAppCommunityObservation, { status: 'complete' }>;
type Pair = Pick<CommunityOpenSelection, 'rootId' | 'rootRevision' | 'childId'>;
type Selection = Readonly<{
  pair: Pair;
  stamp: string;
  runtimeEpoch: string;
  nativeRevision: number;
}>;

function unavailable(
  observation: Exclude<WhatsAppCommunityObservation, RootObservation>,
): TreeFailure {
  if (observation.status === 'partial') return { status: 'partial' };
  if (observation.status === 'unknown') return { status: 'unknown', reason: 'membership' };
  if (observation.reason === 'not_joined') return { status: 'denied' };
  return { status: observation.reason === 'unsupported' ? 'unsupported' : 'error' };
}

function sameObservation(tree: Tree, observation: RootObservation) {
  const { provenance, root, children } = tree.snapshot;
  return (
    observation.provenance.runtimeEpoch === provenance.runtimeEpoch &&
    observation.provenance.observationRevision === provenance.observationRevision &&
    observation.root.rootId === root.rootId &&
    observation.root.rootRevision === root.rootRevision &&
    observation.children.length === children.length &&
    children.every(({ id, kind }) =>
      observation.children.some((item) => item.id === id && item.kind === kind),
    )
  );
}

function visibleTitle(title: string | null): string | null {
  return title && !/[0-9]+(?:-[0-9]+)?@(?:g\.us|newsletter)/iu.test(title) ? title : null;
}

@Injectable()
export class ScopedCommunityTree {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly ownership: ScopedCommunityTreeOwnership,
    private readonly config: AppConfig,
  ) {}

  async read(
    input: ScopedCommunityTreeInput,
    signal: AbortSignal,
  ): Promise<MessageBoxDialogCommunityTreeResponse> {
    const binding = this.ownership.resolve(input);
    const context = {
      subjectId: input.sourceSubjectId,
      scopeRevision: input.credential.scopeRevision,
    };
    if (!binding) return { ...context, status: 'denied' };

    try {
      const initial = await this.capture(binding.tenantId, input, signal);
      const result =
        initial.status === 'ready' ? await this.project(input, initial, signal) : initial;
      return { ...context, ...result };
    } catch (error) {
      if (error instanceof TransactionBusyError) throw error;
      if (error instanceof DomainError) {
        if (['ACCESS_DENIED', 'RESOURCE_UNAVAILABLE', 'LAUNCH_UNAVAILABLE'].includes(error.code))
          return { ...context, status: 'denied' };
        if (error.kind === 'unavailable') return { ...context, status: 'error' };
      }
      throw error;
    }
  }

  async resolve(
    input: ScopedCommunityTreeInput,
    selectors: MessageBoxDialogCommunityOpenRequest,
    signal: AbortSignal,
  ): Promise<Selection | null> {
    const binding = this.ownership.resolve(input);
    if (!binding) return null;
    const tree = await this.capture(binding.tenantId, input, signal);
    if (tree.status !== 'ready') return null;
    const { rootId, rootRevision } = tree.snapshot.root;
    if (
      rootRevision !== selectors.rootRevision ||
      this.selector(tree, 'root', rootId) !== selectors.rootId
    )
      return null;
    const child = tree.snapshot.children.find(
      ({ id, kind }) =>
        isWhatsAppCommunityId(id, kind) &&
        (tree.currentChild === null || tree.currentChild === id) &&
        this.selector(tree, 'child', id) === selectors.childId,
    );
    return child
      ? {
          pair: { rootId, rootRevision, childId: child.id },
          stamp: tree.stamp,
          runtimeEpoch: tree.snapshot.provenance.runtimeEpoch,
          nativeRevision: tree.snapshot.provenance.observationRevision,
        }
      : null;
  }

  async confirm(
    scope: TransactionScope,
    input: ScopedCommunityTreeInput,
    selection: Selection,
    native: Pick<PreparedCommunityOpen, 'runtimeEpoch' | 'nativeRevision'>,
  ): Promise<boolean> {
    if (
      native.runtimeEpoch !== selection.runtimeEpoch ||
      native.nativeRevision !== selection.nativeRevision
    )
      return false;
    const fresh = await this.ownership.capture(scope, input);
    return fresh.status === 'ready' && fresh.stamp === selection.stamp;
  }

  private async project(
    input: ScopedCommunityTreeInput,
    tree: Tree,
    signal: AbortSignal,
  ): Promise<Omit<TreeProjection, 'subjectId' | 'scopeRevision'> | TreeFailure> {
    const bounded = AbortSignal.any([signal, AbortSignal.timeout(6000)]);
    const native = await tree.owner.account.prepareRoot(bounded);
    if (native.status !== 'ready') return unavailable(native);
    if (native.runtimeEpoch !== tree.snapshot.provenance.runtimeEpoch) return { status: 'stale' };
    const root = tree.snapshot.root;
    const observed = await native.observe(
      {
        rootId: root.rootId,
        rootRevision: root.rootRevision,
        authorizationRevision: tree.stamp,
      },
      bounded,
    );
    if (observed.status !== 'complete') return unavailable(observed);
    if (!sameObservation(tree, observed)) return { status: 'stale' };
    if (bounded.aborted || !(await native.isCurrent(bounded))) return { status: 'error' };
    return this.transactions.run(
      {
        admission: input.credential.proof,
        operationId: randomUUID(),
        locks: this.locks(root.account.tenantId, input, root.rootId),
        signal: bounded,
      },
      async (scope) => {
        const current = await this.ownership.capture(scope, input);
        if (current.status !== 'ready') return current;
        if (current.stamp !== tree.stamp) return { status: 'stale' };
        const allowed = new Set(await this.ownership.openable(scope, current));
        return this.response(current, allowed);
      },
    );
  }

  private response(
    tree: Tree,
    allowed: ReadonlySet<string>,
  ): Omit<TreeProjection, 'subjectId' | 'scopeRevision'> | TreeFailure {
    const { root, title, generation, children } = tree.snapshot;
    const current = tree.currentChild;
    if (current !== null && !allowed.has(root.rootId)) return { status: 'denied' };
    const returnToRoot = current !== null;
    return {
      status: 'complete',
      accountId: root.account.accountId,
      rootId: this.selector(tree, 'root', root.rootId),
      rootRevision: root.rootRevision,
      treeGeneration: generation,
      rootTitle: visibleTitle(title),
      currentChildId: returnToRoot ? this.selector(tree, 'child', current) : null,
      children:
        current === null
          ? children
              .filter(({ id }) => allowed.has(id))
              .map(({ id, title }) => ({
                childId: this.selector(tree, 'child', id),
                title: visibleTitle(title),
                canOpen: true,
              }))
          : [],
      returnToRoot,
    };
  }

  private selector(tree: Tree, kind: 'root' | 'child', id: string): string {
    const key = this.config.historyCursorKey;
    if (!key) throw new TreeSelectorsUnavailable();
    return (
      'ct1.' +
      createHmac('sha256', Buffer.from(key, 'base64url'))
        .update(JSON.stringify(['messagebox-scoped-community-selector-v1', tree.stamp, kind, id]))
        .digest('base64url')
    );
  }

  private capture(tenantId: string, input: ScopedCommunityTreeInput, signal: AbortSignal) {
    return this.transactions.run(
      {
        admission: input.credential.proof,
        operationId: randomUUID(),
        locks: this.locks(tenantId, input),
        signal,
      },
      (scope) => this.ownership.capture(scope, input),
    );
  }

  private locks(tenantId: string, input: ScopedCommunityTreeInput, rootId?: string): LockPlan {
    return [
      {
        rank: 10,
        namespace: 'tenant-authority',
        tenantId,
        resourceId: tenantId,
        mode: 'exclusive',
      },
      {
        rank: 20,
        namespace: 'connections-account',
        tenantId,
        resourceId: input.accountId,
        mode: 'shared',
      },
      {
        rank: 30,
        namespace: 'messaging-subject',
        tenantId,
        resourceId: input.sourceSubjectId,
        mode: 'exclusive',
      },
      ...(rootId ? [communityRootLock(tenantId, { accountId: input.accountId, rootId })] : []),
    ];
  }
}

class TreeSelectorsUnavailable extends DomainError {
  readonly code = 'DEPENDENCY_UNAVAILABLE';
  readonly kind = 'unavailable';
  constructor() {
    super('Community selection is temporarily unavailable.');
  }
}
