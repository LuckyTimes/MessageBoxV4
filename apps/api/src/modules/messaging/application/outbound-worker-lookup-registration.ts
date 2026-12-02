import { Injectable, type OnModuleInit } from '@nestjs/common';
import { OriginalSessionReconciliationRegistration } from '#modules/access';
import { OutboundWorkerRepository } from './outbound-worker.repository.js';
import { DeliveryAttemptOwner } from './delivery-attempt-owner.js';
import { OutboundWorkerLookupAuthority } from './outbound-worker-lookup-authority.js';

@Injectable()
export class OutboundWorkerLookupRegistration implements OnModuleInit {
  constructor(
    private readonly owner: DeliveryAttemptOwner,
    private readonly worker: OutboundWorkerLookupAuthority,
    private readonly reconciliation: OriginalSessionReconciliationRegistration,
    private readonly repository: OutboundWorkerRepository,
  ) {}
  onModuleInit(): void {
    this.reconciliation.registerProducer(this.repository);
    this.owner.registerWorker(this.worker);
  }
}
