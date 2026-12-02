import { isDeepStrictEqual } from 'node:util';
import { randomUUID } from 'node:crypto';
import { Injectable, type BeforeApplicationShutdown } from '@nestjs/common';
import { TransactionRunner, DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { OutboundClaim } from '../domain/outbound-outbox.js';
import type { TransactionScope, LockPlan } from '#platform/database/transaction-scope';
import { OutboundWorkerRepository, type OutboundWorkerSeed } from './outbound-worker.repository.js';
import { OutboundWorkerPolicy } from './outbound-worker-policy.js';
import { OutboundWorkerEffects } from './outbound-worker-effects.js';

@Injectable()
export class OutboundWorker implements BeforeApplicationShutdown {
  private readonly stopping = new AbortController();
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly repository: OutboundWorkerRepository,
    private readonly policy: OutboundWorkerPolicy,
    private readonly effects: OutboundWorkerEffects,
  ) {}
  beforeApplicationShutdown(): void {
    this.stopping.abort();
  }
  async execute(
    input: OutboundWorkerSeed,
    signal: AbortSignal,
  ): Promise<'busy' | 'settled' | 'reconcile'> {
    const active = AbortSignal.any([signal, this.stopping.signal]);
    const proof = this.policy.recover(input);
    const discovery = {
      admission: proof,
      operationId: randomUUID(),
      signal: active,
      dbOnlyAttempts: 1 as const,
      locks: workerPlanningLocks(input),
    };
    const seed = await this.transactions.run(discovery, (scope) =>
      this.repository.plan(scope, input),
    );
    const request = { ...discovery, operationId: randomUUID(), locks: workerLocks(seed) };
    const result = await this.transactions.withSessionLocks(request, async (handle) => {
      const claim = await this.transactions.runWithSessionLocks(handle, request, async (scope) => {
        const claimed = await this.repository.claim(scope, {
          ...seed,
          claimId: randomUUID(),
          leaseMilliseconds: 15000,
        });
        if (!claimed) return null;
        await this.authorizeClaim(scope, proof, seed, claimed);
        return claimed;
      });
      if (!claim) return 'busy';
      if (claim.action === 'reconcile') return claim;
      await this.send({ request, handle, seed, proof, claim, active });
      return 'settled' as const;
    });
    if (typeof result === 'string') return result;
    await this.effects.lookups.execute({
      seed,
      proof,
      claim: result,
      signal: active,
      locks: request.locks,
    });
    return 'settled';
  }
  private async authorizeClaim(
    scope: TransactionScope,
    proof: object,
    seed: OutboundWorkerSeed,
    claim: OutboundClaim,
  ): Promise<void> {
    const permission =
      claim.action === 'reconcile'
        ? await this.policy.authorizeReconciliation(
            scope,
            proof,
            await this.repository.loadReconciliation(scope, seed),
          )
        : await this.policy.authorize(scope, proof, await this.repository.load(scope, seed));
    await this.policy.revalidate(scope, permission);
  }
  private async send(
    input: Readonly<{
      request: import('#platform/database/transaction-runner').TransactionRequest;
      handle: import('#platform/database/transaction-scope').SessionLockHandle;
      seed: OutboundWorkerSeed;
      proof: object;
      claim: import('../domain/outbound-outbox.js').OutboundClaim;
      active: AbortSignal;
    }>,
  ): Promise<void> {
    const { request, handle, seed, proof, claim, active } = input;
    await this.transactions.runWithSessionLocks(handle, request, async (scope) => {
      const rows = await this.repository.load(scope, seed);
      const permission = await this.policy.authorize(scope, proof, rows);
      if (!(await this.repository.markSending(scope, claim))) throw new DatabaseUnavailableError();
      const sending = await this.repository.load(scope, seed);
      const record = await this.effects.dispatches.record(
        scope,
        sending,
        permission.authorityRevision,
      );
      await this.repository.bind(scope, record);
      await this.policy.revalidate(scope, permission);
    });
    // runWithSessionLocks has awaited COMMIT. A fresh SQL readback is mandatory.
    const record = await this.transactions.runWithSessionLocks(handle, request, async (scope) => {
      const rows = await this.repository.load(scope, seed);
      const permission = await this.policy.authorize(scope, proof, rows);
      const current = await this.effects.dispatches.record(
        scope,
        rows,
        permission.authorityRevision,
      );
      requireOwnedDispatch(rows, current);
      await this.policy.revalidate(scope, permission);
      return current;
    });
    const result = await this.effects.dispatches.dispatch(request, handle, record, active);
    await this.persist({ request, handle, seed, proof, record, result });
  }
  private async persist(
    input: Readonly<{
      request: import('#platform/database/transaction-runner').TransactionRequest;
      handle: import('#platform/database/transaction-scope').SessionLockHandle;
      seed: OutboundWorkerSeed;
      proof: object;
      record: import('#modules/connections').DispatchReadbackRecord;
      result: import('#modules/connections').DispatchResult;
    }>,
  ): Promise<void> {
    const { request, handle, seed, proof, record, result } = input;
    await this.transactions.runWithSessionLocks(handle, request, async (scope) => {
      const rows = await this.repository.load(scope, seed);
      const permission = await this.policy.authorize(scope, proof, rows);
      requireOwnedDispatch(rows, record);
      if (result.kind === 'not_initiated')
        await this.repository.defer(scope, record, result.reason);
      else {
        const checked = await this.effects.dispatches.consume(
          scope,
          record,
          result.observation,
          rows.claim,
        );
        await this.repository.finish(scope, record, checked.result);
      }
      await this.policy.revalidate(scope, permission);
    });
  }
}
function workerPlanningLocks(seed: OutboundWorkerSeed): LockPlan {
  const tenantId = seed.tenantId;
  return [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
    {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: seed.subjectId,
      mode: 'exclusive',
    },
  ];
}
export function workerLocks(seed: OutboundWorkerSeed): LockPlan {
  const tenantId = seed.tenantId;
  return [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
    ...[...seed.accountIds].sort().map((resourceId) => ({
      rank: 20 as const,
      namespace: 'connections-account',
      tenantId,
      resourceId,
      mode: 'exclusive' as const,
    })),
    {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: seed.subjectId,
      mode: 'exclusive',
    },
    {
      rank: 40,
      namespace: 'messaging-message',
      tenantId,
      resourceId: seed.messageId,
      mode: 'exclusive',
    },
    ...[
      { namespace: 'messaging-outbox', resourceId: seed.outboxId },
      { namespace: 'messaging-send-attempt', resourceId: seed.attemptId },
    ]
      .sort(
        (a, b) =>
          a.namespace.localeCompare(b.namespace) || a.resourceId.localeCompare(b.resourceId),
      )
      .map((lock) => ({ ...lock, rank: 50 as const, tenantId, mode: 'exclusive' as const })),
  ];
}

function requireOwnedDispatch(
  rows: import('./outbound-worker.repository.js').OutboundWorkerRows,
  record: import('#modules/connections').DispatchReadbackRecord,
): void {
  if (
    !isDeepStrictEqual(rows.committedDispatch, record) ||
    rows.nativeIdentityFingerprint !== record.nativeIdentityFingerprint ||
    JSON.stringify([
      rows.claim.claimId,
      rows.claim.claimRevision,
      rows.claim.attemptId,
      rows.claim.attemptRevision,
      rows.claim.providerKey,
      rows.claim.leaseExpiresAt,
    ]) !==
      JSON.stringify([
        record.claimId,
        record.claimRevision,
        record.attemptId,
        record.attemptRevision,
        record.providerKey,
        record.leaseExpiresAt,
      ])
  )
    throw new DatabaseUnavailableError();
}
