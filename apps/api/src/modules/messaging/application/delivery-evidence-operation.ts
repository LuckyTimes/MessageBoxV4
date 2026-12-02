import { Injectable } from '@nestjs/common';
import { DeliveryObservationFacade } from '#modules/connections';
import type { LocalMutationHeaders } from '#modules/identity';
import type { TransactionScope, LockPlan } from '#platform/database/transaction-scope';
import { DeliveryEvidenceUnavailableError } from '../domain/delivery-recovery.js';
import {
  DeliveryObservationRepository,
  DeliveryCandidatesChangedError,
  type DeliveryDiscovery,
  type DeliveryEvidenceHandle,
  type AppliedDeliveryEvidence,
} from './delivery-observations.js';
import { DeliveryMutationScope, type DeliveryScopeContext } from './delivery-recovery-scope.js';
import { deliveryFinalLocks } from './delivery-recovery-planning.js';

interface EvidencePlan {
  readonly tenantId: string;
  readonly operationId: string;
  readonly locks: LockPlan;
}
@Injectable()
export class DeliveryEvidenceOperation {
  constructor(
    private readonly scopes: DeliveryMutationScope,
    private readonly observations: DeliveryObservationFacade,
    private readonly repository: DeliveryObservationRepository,
  ) {}
  private plan(evidence: DeliveryEvidenceHandle): EvidencePlan {
    if (evidence.kind === 'event') return this.observations.planEvent(evidence.handle);
    const plan = this.observations.planObservation(evidence.handle);
    return { ...plan, tenantId: plan.snapshot.tenantId };
  }
  async execute<T>(
    headers: LocalMutationHeaders,
    evidence: DeliveryEvidenceHandle,
    work: (context: DeliveryScopeContext, discovery: DeliveryDiscovery) => Promise<T>,
  ): Promise<T> {
    const plan = this.plan(evidence);
    for (let attempt = 0; attempt < 3; attempt++) {
      const discovery = await this.scopes.run(
        headers,
        {
          operationId: plan.operationId + ':discover',
          locks: (binding) => {
            if (binding.tenantId !== plan.tenantId) throw new DeliveryEvidenceUnavailableError();
            return plan.locks.filter((lock) => lock.rank <= 20);
          },
        },
        (context) => this.repository.discover(context.scope, evidence),
      );
      try {
        return await this.scopes.run(
          headers,
          {
            operationId: plan.operationId,
            locks: (binding) => {
              if (binding.tenantId !== plan.tenantId) throw new DeliveryEvidenceUnavailableError();
              return deliveryFinalLocks(plan.locks, discovery.subjectIds);
            },
          },
          (context) => work(context, discovery),
        );
      } catch (error: unknown) {
        // This error can only be emitted before the one-use producer handle is consumed.
        if (!(error instanceof DeliveryCandidatesChangedError)) throw error;
      }
    }
    throw new DeliveryEvidenceUnavailableError();
  }
  apply(
    scope: TransactionScope,
    evidence: DeliveryEvidenceHandle,
    discovery: DeliveryDiscovery,
  ): Promise<AppliedDeliveryEvidence> {
    return this.repository.apply(scope, evidence, discovery);
  }
}
