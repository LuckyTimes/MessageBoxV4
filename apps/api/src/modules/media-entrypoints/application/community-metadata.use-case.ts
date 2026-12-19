import { Injectable } from '@nestjs/common';
import {
  isWhatsAppCommunityId,
  type WhatsAppCommunityObservation,
  type WhatsAppCommunityTreePreparation,
} from '#modules/connections';
import type { LocalMutationHeaders } from '#modules/identity';
import {
  CommunityMetadata,
  CommunitySnapshots,
  type CommunityAuthority,
  type CommunityDialogs,
  type CommunityMetadataResult,
} from '#modules/media';
import type { LockKey, TransactionScope } from '#platform/database/transaction-scope';
import {
  CommunityMetadataOwnership,
  CommunityMetadataSessions,
  type CommunityChildLock,
  type MetadataOwner,
  type MetadataSession,
  type MetadataTarget,
} from './community-metadata-authority.js';

type NativeTree = Extract<WhatsAppCommunityTreePreparation, { status: 'ready' }>;
type PreparedMetadata = Readonly<{
  target: MetadataTarget;
  session: MetadataSession;
  rootLock: LockKey;
  owner: MetadataOwner;
  native: NativeTree;
  signal: AbortSignal;
}>;

type DialogReads = Awaited<ReturnType<CommunityMetadataOwnership['project']>>;
type ScopedProjection<T> = (
  scope: TransactionScope,
  childIds: readonly string[],
  earlier: DialogReads,
) => Promise<T>;

// Each batch fits the cabinet lock limit and the database transaction deadline.
const subjectBatchSize = 64;
const dialogReadBatchSize = 16;
const discoveryConcurrency = 4;

function childBatches<T>(children: readonly T[], size: number): (readonly T[])[] {
  const batches = [];
  for (let offset = 0; offset < children.length; offset += size)
    batches.push(children.slice(offset, offset + size));
  return batches;
}

function projectionLocks(root: LockKey, children: readonly CommunityChildLock[]) {
  const locks = new Map([[root.resourceId, root]]);
  for (const { lock } of children) locks.set(lock.resourceId, lock);
  return [...locks.values()];
}

const unavailable = { status: 'error', reason: 'provider_unavailable' } as const;
const unavailableTarget = { status: 'denied' } as const;
const stale = { status: 'stale' } as const;

type NativeRefusal = Extract<WhatsAppCommunityObservation, { status: 'unknown' | 'unavailable' }>;
type MetadataRefusal = Exclude<CommunityMetadataResult, { status: 'complete' }>;

function communityObservationFailure(observation: NativeRefusal): MetadataRefusal {
  if (observation.status === 'unknown') {
    if (observation.reason === 'invalid_observation')
      return { status: 'error', reason: 'invalid_snapshot' };
    return { status: 'unknown', reason: observation.reason };
  }
  switch (observation.reason) {
    case 'not_joined':
    case 'authority_unavailable':
      return unavailableTarget;
    case 'unsupported':
      return { status: 'unsupported' };
    case 'provider_unavailable':
    case 'cancelled':
      return unavailable;
  }
}

function nativeOutcome(observation: WhatsAppCommunityObservation) {
  switch (observation.status) {
    case 'complete':
      return observation;
    case 'partial':
      return { status: 'partial' as const, root: observation.root };
    case 'unavailable':
    case 'unknown':
      return { status: 'refused' as const, result: communityObservationFailure(observation) };
  }
}

@Injectable()
export class ReadCurrentCommunity {
  constructor(
    private readonly sessions: CommunityMetadataSessions,
    private readonly owners: CommunityMetadataOwnership,
    private readonly snapshots: CommunitySnapshots,
  ) {}

  async execute(
    headers: LocalMutationHeaders,
    input: MetadataTarget,
    signal: AbortSignal,
  ): Promise<CommunityMetadataResult> {
    const target = { accountId: input.accountId.toLowerCase(), rootId: input.rootId };
    const session = await this.sessions.open(headers, target, signal);
    if (!isWhatsAppCommunityId(target.rootId)) return unavailableTarget;

    const root = await session.run([], (scope) =>
      this.owners.discoverRoot(scope, session.proof, target),
    );
    if (!root) return unavailableTarget;
    if (root.status === 'unsupported') return { status: 'unsupported' } as const;
    if (root.status !== 'ready') return unavailable;

    const owner = await session.run([root.lock], (scope) =>
      this.owners.current(scope, session.proof, target),
    );
    if (!owner) return unavailableTarget;

    const native = await owner.account.prepare(signal);
    if (native.status !== 'ready') {
      const current = await session.run([root.lock], (scope) =>
        this.owners.current(scope, session.proof, target),
      );
      return current?.actor.authorizationRevision === owner.actor.authorizationRevision
        ? communityObservationFailure(native)
        : stale;
    }
    return this.publish({ target, session, rootLock: root.lock, owner, native, signal });
  }

  private publish(input: PreparedMetadata) {
    const { target, session, owner, native, signal } = input;
    const revision = owner.actor.authorizationRevision;
    let childLocks: readonly CommunityChildLock[] = [];
    let projection: { childIds: readonly string[]; earlier: DialogReads };
    const authority: Pick<CommunityAuthority, 'metadata' | 'withScope'> = {
      withScope: (_request, work) =>
        this.withProjection(input, childLocks, (scope, childIds, earlier) => {
          projection = { childIds, earlier };
          return work(scope);
        }),
      metadata: async (scope) => {
        const current = await this.owners.current(scope, session.proof, target);
        if (current?.actor.authorizationRevision !== revision) return null;
        return {
          actor: current.actor,
          root: current.root,
          dialogReadPlan: current.lookup.readPlan,
          capability: true,
          membership: 'unknown',
          runtimeEpoch: native.runtimeEpoch,
        };
      },
    };
    const dialogs: CommunityDialogs = {
      findAllowed: async (scope, { readPlan }) => [
        ...projection.earlier,
        ...(await this.owners.project(
          scope,
          { account: owner.account.resource, readPlan, subjectScope: owner.lookup.subjectScope },
          projection.childIds,
        )),
      ],
    };
    const metadata = new CommunityMetadata(authority, this.snapshots, dialogs, {
      observe: async ({ rootId, rootRevision }, active) => {
        const observation = await native.observe(
          { rootId, rootRevision, authorizationRevision: revision },
          active,
        );
        const planned = await this.planChildren(input, observation);
        if (!planned || !(await native.isCurrent(active)))
          return { status: 'refused', result: stale };
        childLocks = planned;
        return nativeOutcome(observation);
      },
    });
    return metadata.execute({ ...target, proof: session.proof, operation: 'refresh', signal });
  }

  private async withProjection<T>(
    input: PreparedMetadata,
    children: readonly CommunityChildLock[],
    work: ScopedProjection<T>,
  ): Promise<T> {
    const { session, rootLock } = input;
    if (children.length <= dialogReadBatchSize) {
      return session.run(projectionLocks(rootLock, children), (scope) =>
        work(
          scope,
          children.map(({ childId }) => childId),
          [],
        ),
      );
    }
    const batches = childBatches(children, subjectBatchSize);
    const release = Promise.withResolvers<undefined>();
    const cancel = new AbortController();
    const held = batches.map((batch) => this.holdProjection(input, batch, release.promise, cancel));
    const drained = Promise.allSettled(held.map(({ done }) => done));
    try {
      const earlier = await Promise.all(held.map(({ ready }) => ready));
      return await session.run(
        [rootLock],
        (scope) => work(scope, [], earlier.flat()),
        cancel.signal,
      );
    } finally {
      release.resolve(undefined);
      await drained;
    }
  }

  private holdProjection(
    { session, rootLock, target, owner }: PreparedMetadata,
    batch: readonly CommunityChildLock[],
    release: Promise<undefined>,
    cancel: AbortController,
  ) {
    const ready = Promise.withResolvers<DialogReads>();
    const reads = childBatches(batch, dialogReadBatchSize).map(
      (children) => async (scope: TransactionScope) => {
        const current = await this.owners.current(scope, session.proof, target);
        return current?.actor.authorizationRevision === owner.actor.authorizationRevision
          ? this.owners.project(
              scope,
              current.lookup,
              children.map(({ childId }) => childId),
            )
          : [];
      },
    );
    // Retain these T30 locks across the bounded reads and through publication.
    const done = session
      .retain(projectionLocks(rootLock, batch), {
        reads,
        cancel: cancel.signal,
        consume: (results) => {
          ready.resolve(results.flat());
          return release;
        },
      })
      .catch((error: unknown) => {
        ready.reject(error);
        cancel.abort();
        throw error;
      });
    return { ready: ready.promise, done };
  }

  private async planChildren(
    { session, rootLock, target, owner }: PreparedMetadata,
    observation: Awaited<ReturnType<NativeTree['observe']>>,
  ): Promise<readonly CommunityChildLock[] | null> {
    if (observation.status !== 'complete') return [];
    const batches = childBatches(
      observation.children.map(({ id }) => id),
      dialogReadBatchSize,
    );
    const locks: CommunityChildLock[] = [];
    for (const wave of childBatches(batches, discoveryConcurrency)) {
      const resolved = await Promise.all(
        wave.map((childIds) =>
          session.run([rootLock], async (scope) => {
            const current = await this.owners.current(scope, session.proof, target);
            if (current?.actor.authorizationRevision !== owner.actor.authorizationRevision)
              return null;
            return this.owners.lockChildren(scope, current, childIds);
          }),
        ),
      );
      if (resolved.some((batch) => batch === null)) return null;
      locks.push(...resolved.flatMap((batch) => batch ?? []));
    }
    return locks;
  }
}
