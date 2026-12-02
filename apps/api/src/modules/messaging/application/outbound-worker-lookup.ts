import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { DeliveryObservationFacade } from '#modules/connections';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { LockPlan, LockKey } from '#platform/database/transaction-scope';
import type { OutboundClaim } from '../domain/outbound-outbox.js';
import type { OutboundWorkerSeed } from './outbound-worker.repository.js';
import { DeliveryObservationRepository } from './delivery-observations.js';
import { OutboundWorkerLookupAuthority } from './outbound-worker-lookup-authority.js';

@Injectable()
export class OutboundWorkerLookup {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly authority: OutboundWorkerLookupAuthority,
    private readonly observations: DeliveryObservationFacade,
    private readonly evidence: DeliveryObservationRepository,
  ) {}
  async execute(
    input: Readonly<{
      seed: OutboundWorkerSeed;
      proof: object;
      claim: OutboundClaim;
      signal: AbortSignal;
      locks: LockPlan;
    }>,
  ): Promise<void> {
    const { seed, proof, claim, signal, locks } = input;
    const operationId = randomUUID();
    const request = {
      admission: proof,
      operationId: randomUUID(),
      locks,
      signal,
      dbOnlyAttempts: 1 as const,
    };
    const snapshot = await this.transactions.run(request, (scope) =>
      this.authority.snapshot(scope, seed, proof, operationId),
    );
    const prepared = await this.observations.prepare(
      { ...request, operationId: 'delivery:prepare:' + operationId },
      this.authority.authorization(seed, proof, claim, snapshot),
    );
    const observed = await this.observations.observe(prepared, signal);
    const plan = this.observations.planObservation(observed);
    const base = {
      ...request,
      operationId: plan.operationId,
      locks: mergeWorkerLocks(locks, plan.locks),
    };
    const evidence = { kind: 'lookup' as const, handle: observed, authorization: null };
    const discovery = await this.transactions.run(base, (scope) =>
      this.evidence.discover(scope, evidence),
    );
    await this.apply({ base, evidence, discovery, seed, proof, claim, snapshot });
  }
  private async apply(
    input: Readonly<{
      base: import('#platform/database/transaction-runner').TransactionRequest;
      evidence: Readonly<{ kind: 'lookup'; handle: object; authorization: null }>;
      discovery: import('./delivery-observations.js').DeliveryDiscovery;
      seed: OutboundWorkerSeed;
      proof: object;
      claim: OutboundClaim;
      snapshot: import('#modules/connections').DeliveryAttemptSnapshot;
    }>,
  ): Promise<void> {
    const { base, evidence, discovery, seed, proof, claim, snapshot } = input;
    const subjects: LockPlan = discovery.subjectIds.map((resourceId) => ({
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: seed.tenantId,
      resourceId,
      mode: 'exclusive',
    }));
    const authorization = this.authority.authorization(seed, proof, claim, snapshot);
    await this.transactions.run(
      { ...base, locks: mergeWorkerLocks(base.locks, subjects) },
      async (scope) => {
        await this.authority.load(scope, authorization);
        await this.evidence.apply(scope, { ...evidence, authorization }, discovery);
        await this.authority.revalidate(scope, authorization);
      },
    );
  }
}
export function mergeWorkerLocks(left: LockPlan, right: LockPlan): LockPlan {
  const all = new Map<string, LockKey>();
  for (const lock of [...left, ...right]) {
    const key = JSON.stringify([lock.rank, lock.namespace, lock.tenantId, lock.resourceId]);
    const previous = all.get(key);
    all.set(key, { ...lock, mode: previous?.mode === 'exclusive' ? 'exclusive' : lock.mode });
  }
  return [...all.values()].sort(
    (a, b) =>
      a.rank - b.rank ||
      a.namespace.localeCompare(b.namespace) ||
      a.tenantId.localeCompare(b.tenantId) ||
      a.resourceId.localeCompare(b.resourceId),
  );
}
