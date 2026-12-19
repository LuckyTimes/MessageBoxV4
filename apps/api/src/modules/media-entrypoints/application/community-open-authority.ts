import { randomUUID } from 'node:crypto';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import {
  CommunityDialogReader,
  type CommunityDialogRead,
  type CommunityOpenTarget,
  type CommunityOpenTargetAuthority,
} from '#modules/messaging';
import { TransactionRunner, type TransactionRequest } from '#platform/database/transaction-runner';
import type { LockKey, LockPlan, TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import {
  communityRootLock,
  validCommunityChild,
  type CommunityChildSelection,
} from './community-child-reads.js';
import { CommunityPairCredential, CommunityPairOwnership } from './community-pair-ownership.js';

export type CommunityOpenSelection = Omit<CommunityChildSelection, 'credential' | 'evidence'> &
  Readonly<{
    sourceSubjectId: string;
    credential: Readonly<{ kind: 'dialog_iframe'; proof: object; scopeRevision: number }>;
  }>;

export type PreparedCommunityOpen = Readonly<{
  locks: LockPlan;
  signal: AbortSignal;
  runtimeEpoch: string;
  nativeRevision: number;
  findTarget(scope: TransactionScope): Promise<CommunityDialogRead | null>;
  openTarget(scope: TransactionScope): Promise<CommunityDialogRead | null>;
}>;

function openSourceLock(tenantId: string, target: CommunityOpenSelection): LockKey {
  return {
    rank: 30,
    namespace: 'messaging-subject',
    tenantId,
    resourceId: target.sourceSubjectId,
    mode: 'exclusive',
  };
}

export abstract class CommunityOpenAuthority {
  abstract withPreparedOpen<T>(
    target: CommunityOpenSelection,
    signal: AbortSignal,
    work: (prepared: PreparedCommunityOpen) => Promise<T>,
  ): Promise<T | null>;
}

type NativePairWitness = Readonly<{
  revision: string;
  provenance: Readonly<{ runtimeEpoch: string; observationRevision: number }>;
}>;

const nativeEpoch = /^[0-9a-f]{64}$/u;

type PreparedOpenPair = Readonly<{
  target: CommunityOpenSelection;
  witness: NativePairWitness;
  deadline: number;
  signal: AbortSignal;
}>;

class CommunityProofUnavailable extends DomainError {
  readonly code = 'DEPENDENCY_UNAVAILABLE';
  readonly kind = 'unavailable';

  constructor() {
    super('Dependency unavailable.');
  }
}

function ownershipDenied(error: unknown): boolean {
  return (
    error instanceof DomainError &&
    ['ACCESS_DENIED', 'RESOURCE_UNAVAILABLE', 'SESSION_UNAVAILABLE', 'LAUNCH_UNAVAILABLE'].includes(
      error.code,
    )
  );
}

function communityOpenLocks(
  tenantId: string,
  target: CommunityOpenSelection,
  subjects: LockPlan,
): LockPlan {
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
      resourceId: target.accountId,
      mode: 'shared',
    },
    ...subjects,
    communityRootLock(tenantId, target),
  ];
}

@Injectable()
export class ScopedCommunityOpenAuthority
  extends CommunityOpenAuthority
  implements CommunityOpenTargetAuthority, OnModuleInit
{
  private readonly openPairs = new WeakMap<object, PreparedOpenPair>();

  constructor(
    private readonly transactions: TransactionRunner,
    private readonly credentials: CommunityPairCredential,
    private readonly owners: CommunityPairOwnership,
    private readonly dialogs: CommunityDialogReader,
  ) {
    super();
  }

  onModuleInit(): void {
    this.dialogs.registerOpenTargetAuthority(this);
  }

  async withPreparedOpen<T>(
    input: CommunityOpenSelection,
    signal: AbortSignal,
    work: (prepared: PreparedCommunityOpen) => Promise<T>,
  ): Promise<T | null> {
    if (signal.aborted || !validCommunityChild(input)) return null;
    const target = Object.freeze({ ...input, credential: Object.freeze({ ...input.credential }) });
    const binding = this.credentials.resolve(target.credential);
    if (!binding) return null;
    const deadline = performance.now() + 5000;
    const bounded = AbortSignal.any([signal, AbortSignal.timeout(5000)]);
    const source = openSourceLock(binding.tenantId, target);
    const plan = {
      admission: target.credential.proof,
      operationId: randomUUID(),
      locks: communityOpenLocks(binding.tenantId, target, [source]),
      signal: bounded,
    };
    const witness = await this.prepareOpenPair(target, plan);
    if (!witness) return null;
    const evidence = Object.freeze({});
    this.openPairs.set(evidence, { target, witness, deadline, signal: bounded });
    try {
      const destination = await this.transactions.run(
        { ...plan, operationId: randomUUID() },
        (scope) => this.dialogs.discoverOpenTargetLock(scope, evidence),
      );
      if (!destination || destination.resourceId === source.resourceId) return null;
      const subjects = [source, { ...destination, mode: 'exclusive' } as const].sort((a, b) =>
        a.resourceId.localeCompare(b.resourceId),
      );
      return await work(
        Object.freeze({
          locks: communityOpenLocks(binding.tenantId, target, subjects),
          signal: bounded,
          runtimeEpoch: witness.provenance.runtimeEpoch,
          nativeRevision: witness.provenance.observationRevision,
          findTarget: (scope: TransactionScope) => this.dialogs.findOpenTarget(scope, evidence),
          openTarget: (scope: TransactionScope) => this.dialogs.openTarget(scope, evidence),
        }),
      );
    } finally {
      this.openPairs.delete(evidence);
    }
  }

  async authorizeOpenTarget(
    scope: TransactionScope,
    evidence: object,
    intent?: 'create_unassigned',
  ): Promise<CommunityOpenTarget | null> {
    const prepared = this.openPairs.get(evidence);
    if (!prepared || !nativeEpoch.test(prepared.witness.provenance.runtimeEpoch)) return null;
    const live = () => !prepared.signal.aborted && performance.now() < prepared.deadline;
    if (!live()) return null;
    const { target } = prepared;
    for (const lock of communityOpenLocks(scope.tenantId, target, [
      openSourceLock(scope.tenantId, target),
    ])) {
      this.transactions.assertActive(scope, lock);
    }
    const current = await this.captureOpenSource(scope, target, intent);
    // The witness carries the bracketed provider epoch. Only local facts are read in this scope.
    if (current?.revision !== prepared.witness.revision || !live()) return null;
    return Object.freeze(current.target);
  }

  private async prepareOpenPair(
    target: CommunityOpenSelection,
    request: TransactionRequest & Readonly<{ signal: AbortSignal }>,
  ): Promise<NativePairWitness | null> {
    const { signal } = request;
    const capture = () =>
      this.transactions.run({ ...request, operationId: randomUUID() }, (scope) =>
        this.captureOpenSource(scope, target),
      );
    try {
      const before = await capture();
      if (!before) return null;
      const active = AbortSignal.any([signal, AbortSignal.timeout(3000)]);
      const stillAllowed = async () => before.revision === (await capture())?.revision;
      return await this.observeOpenPair(target, before, active, stillAllowed);
    } catch (error) {
      if (ownershipDenied(error)) return null;
      throw error;
    }
  }

  private async observeOpenPair(
    target: CommunityOpenSelection,
    before: NonNullable<Awaited<ReturnType<ScopedCommunityOpenAuthority['captureOpenSource']>>>,
    active: AbortSignal,
    stillAllowed: () => Promise<boolean>,
  ): Promise<NativePairWitness | null> {
    const native = await before.account.prepareRoot(active);
    if (!(await stillAllowed())) return null;
    if (native.status !== 'ready') {
      if (native.status === 'unavailable' && native.reason === 'provider_unavailable')
        throw new CommunityProofUnavailable();
      return null;
    }
    const { rootId, childId } = target;
    const observed = await before.account.readForOpen({
      rootId,
      childId,
      signal: active,
      stillAllowed,
    });
    if (observed.status === 'unavailable') {
      if (!(await stillAllowed())) return null;
      throw new CommunityProofUnavailable();
    }
    if (observed.status !== 'joined' || active.aborted) return null;
    return observed.provenance.runtimeEpoch === native.runtimeEpoch
      ? Object.freeze({ provenance: observed.provenance, revision: before.revision })
      : null;
  }

  private async captureOpenSource(
    scope: TransactionScope,
    target: CommunityOpenSelection,
    intent?: 'create_unassigned',
  ) {
    try {
      const current = await this.credentials.current(scope, target.credential);
      if (current?.kind !== 'dialog_iframe' || current.subjectId !== target.sourceSubjectId)
        return null;
      return await this.owners.captureOpenSource(scope, target, current, intent);
    } catch (error) {
      if (ownershipDenied(error)) return null;
      throw error;
    }
  }
}
