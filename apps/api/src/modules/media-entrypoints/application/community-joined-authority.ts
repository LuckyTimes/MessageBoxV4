import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { DomainError } from '#shared/domain/domain-error';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { LockPlan, TransactionScope } from '#platform/database/transaction-scope';
import {
  CurrentCommunityJoinedAuthority,
  communityRootLock,
  validCommunityChild,
  type CommunityChildSelection,
  type CurrentCommunityJoinedGrant,
} from './community-child-reads.js';
import {
  CommunityPairCredential,
  CommunityPairOwnership,
  type CommunityPairOwner,
} from './community-pair-ownership.js';

type PreparedPair = Readonly<{
  target: CommunityChildSelection;
  grant: CurrentCommunityJoinedGrant;
  signal: AbortSignal;
}>;

function sameSelection(a: CommunityChildSelection, b: CommunityChildSelection): boolean {
  return (
    a.accountId === b.accountId &&
    a.rootId === b.rootId &&
    a.rootRevision === b.rootRevision &&
    a.childId === b.childId &&
    a.credential.kind === b.credential.kind &&
    a.credential.proof === b.credential.proof &&
    a.credential.scopeRevision === b.credential.scopeRevision
  );
}

function ownershipDenied(error: unknown): boolean {
  return (
    error instanceof DomainError &&
    ['ACCESS_DENIED', 'RESOURCE_UNAVAILABLE', 'SESSION_UNAVAILABLE', 'LAUNCH_UNAVAILABLE'].includes(
      error.code,
    )
  );
}

@Injectable()
export class StockCommunityJoinedAuthority extends CurrentCommunityJoinedAuthority {
  private readonly prepared = new WeakMap<object, PreparedPair>();

  constructor(
    private readonly transactions: TransactionRunner,
    private readonly credentials: CommunityPairCredential,
    private readonly owners: CommunityPairOwnership,
  ) {
    super();
  }

  override async withPrepared<T>(
    input: CommunityChildSelection,
    signal: AbortSignal,
    work: (target: CommunityChildSelection, subjectLocks: LockPlan) => Promise<T>,
  ): Promise<T | null> {
    if (signal.aborted || !validCommunityChild(input)) return null;
    const target = Object.freeze({
      accountId: input.accountId.toLowerCase(),
      rootId: input.rootId,
      rootRevision: input.rootRevision,
      childId: input.childId,
      credential: Object.freeze({ ...input.credential }),
    });
    const bounded = AbortSignal.any([signal, AbortSignal.timeout(5000)]);
    const validUntilMs = Date.now() + 5000;
    const prepared = await this.prepare(target, bounded, validUntilMs);
    if (!prepared || bounded.aborted) return null;

    const evidence = Object.freeze({});
    this.prepared.set(evidence, { target, grant: prepared.grant, signal: bounded });
    try {
      return await work(Object.freeze({ ...target, evidence }), prepared.subjectLocks);
    } finally {
      this.prepared.delete(evidence);
    }
  }

  override async current(
    scope: TransactionScope,
    target: CommunityChildSelection,
  ): Promise<CurrentCommunityJoinedGrant | null> {
    const entry = target.evidence && this.prepared.get(target.evidence);
    if (!entry || !sameSelection(entry.target, target) || !this.live(entry)) return null;
    const binding = this.transactions.assertActive(
      scope,
      communityRootLock(scope.tenantId, target),
    );
    if (
      binding.tenantId !== entry.grant.link.root.account.tenantId ||
      binding.actorId !== entry.grant.actorId
    )
      return null;
    const current = await this.capture(scope, entry.target);
    return current?.revision === entry.grant.authorizationRevision && this.live(entry)
      ? entry.grant
      : null;
  }

  private live(entry: PreparedPair): boolean {
    return !entry.signal.aborted && Date.now() < entry.grant.validUntilMs;
  }

  private async prepare(
    target: CommunityChildSelection,
    signal: AbortSignal,
    validUntilMs: number,
  ) {
    try {
      return await this.readPair(target, signal, validUntilMs);
    } catch (error) {
      if (signal.aborted || ownershipDenied(error)) return null;
      throw error;
    }
  }

  private async readPair(
    target: CommunityChildSelection,
    signal: AbortSignal,
    validUntilMs: number,
  ) {
    const binding = this.credentials.resolve(target.credential);
    if (!binding) return null;
    const request = this.plan(binding.tenantId, target, signal);
    const subjectLocks = await this.discover(request, target);
    if (!subjectLocks) return null;
    const capture = () =>
      this.transactions.run(
        {
          ...request,
          operationId: randomUUID(),
          locks: this.locks(binding.tenantId, target, subjectLocks),
        },
        (scope) => this.capture(scope, target),
      );

    const before = await capture();
    if (!before) return null;
    const provenance = await before.account.read({
      rootId: target.rootId,
      childId: target.childId,
      signal,
      stillAllowed: async () => before.revision === (await capture())?.revision,
    });
    if (!provenance || Date.now() >= validUntilMs) return null;

    const grant: CurrentCommunityJoinedGrant = Object.freeze({
      actorId: binding.actorId,
      subjectScope: Object.freeze({ ...before.subjectScope }),
      scopeRevision: target.credential.scopeRevision,
      authorizationRevision: before.revision,
      nativeIdentityFingerprint: before.account.fingerprint,
      provenance,
      validUntilMs,
      link: Object.freeze({
        root: Object.freeze({
          account: before.account.resource,
          rootId: target.rootId,
          rootRevision: target.rootRevision,
        }),
        childId: target.childId,
        membership: 'joined',
      }),
    });
    return { grant, subjectLocks };
  }

  private async capture(
    scope: TransactionScope,
    target: CommunityChildSelection,
  ): Promise<CommunityPairOwner | null> {
    const subjectScope = await this.credentials.current(scope, target.credential);
    return subjectScope ? this.owners.capture(scope, target, subjectScope) : null;
  }

  private discover(
    request: ReturnType<StockCommunityJoinedAuthority['plan']>,
    target: CommunityChildSelection,
  ) {
    return this.transactions.run(request, async (scope) => {
      const subjectScope = await this.credentials.current(scope, target.credential);
      return subjectScope ? this.owners.discover(scope, target, subjectScope) : null;
    });
  }

  private plan(tenantId: string, target: CommunityChildSelection, signal: AbortSignal) {
    return {
      admission: target.credential.proof,
      operationId: randomUUID(),
      locks: this.locks(tenantId, target, []),
      signal,
    };
  }

  private locks(tenantId: string, target: CommunityChildSelection, subjects: LockPlan): LockPlan {
    return [
      {
        rank: 10,
        namespace: 'tenant-authority',
        tenantId,
        resourceId: tenantId,
        mode: target.credential.kind === 'dialog_iframe' ? 'exclusive' : 'shared',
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
}
