import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { DeliveryObservationFacade } from '#modules/connections';
import type { LocalMutationHeaders } from '#modules/identity';
import type { CurrentDelivery } from './delivery-recovery.repository.js';
import { DeliveryMutationScope } from './delivery-recovery-scope.js';
import { DeliveryRecoveryOperation } from './delivery-recovery-operation.js';
import { deliveryTenantLocks, deliveryMessageLocks } from './delivery-recovery-planning.js';
import { deliveryAttemptSnapshot } from './delivery-attempt-owner.js';
import { DeliveryRecoveryLookup } from './delivery-recovery-lookup.js';
import { DeliveryEvidenceOperation } from './delivery-evidence-operation.js';

export interface DeliveryReceiptResult {
  readonly inserted: boolean;
  readonly changed: boolean;
  readonly pending: boolean;
}
/** Server-owned explicit recovery, never a browser provider lookup or background polling loop. */
export abstract class DeliveryRecoveryFacade {
  abstract reconcile(
    headers: LocalMutationHeaders,
    messageId: string,
    signal: AbortSignal,
  ): Promise<CurrentDelivery>;
  abstract receive(
    headers: LocalMutationHeaders,
    reference: unknown,
    signal: AbortSignal,
  ): Promise<DeliveryReceiptResult>;
}
@Injectable()
export class DeliveryReconcileUseCase {
  constructor(
    private readonly scopes: DeliveryMutationScope,
    private readonly operation: DeliveryRecoveryOperation,
    private readonly lookup: DeliveryRecoveryLookup,
    private readonly evidence: DeliveryEvidenceOperation,
  ) {}
  async execute(
    headers: LocalMutationHeaders,
    messageId: string,
    signal: AbortSignal,
  ): Promise<CurrentDelivery> {
    const location = await this.scopes.run(
      headers,
      {
        operationId: 'delivery:reconcile:discover',
        locks: (binding) => deliveryTenantLocks(binding.tenantId),
      },
      (context) => this.operation.locate(context, messageId),
    );
    const prepared = await this.scopes.run(
      headers,
      {
        operationId: 'delivery:reconcile:inspect',
        locks: (binding) => deliveryMessageLocks(binding, location, null, false),
      },
      async (context) => {
        const current = await this.operation.read(context, location, null);
        return deliveryAttemptSnapshot(current.current, context.binding, randomUUID(), null);
      },
    );
    const handle = await this.lookup.observe(headers, prepared, null, signal);
    return this.evidence.execute(
      headers,
      { kind: 'lookup', handle, authorization: null },
      async (context, discovery) => {
        const authorization = this.lookup.authorization(context, prepared, null);
        await this.evidence.apply(
          context.scope,
          { kind: 'lookup', handle, authorization },
          discovery,
        );
        return (await this.operation.read(context, location, null)).current;
      },
    );
  }
}
@Injectable()
export class DeliveryReceiptUseCase {
  constructor(
    private readonly observations: DeliveryObservationFacade,
    private readonly evidence: DeliveryEvidenceOperation,
  ) {}
  async execute(
    headers: LocalMutationHeaders,
    reference: unknown,
    signal: AbortSignal,
  ): Promise<DeliveryReceiptResult> {
    const handle = await this.observations.authenticateEvent(reference, signal);
    const source = { kind: 'event', handle } satisfies {
      readonly kind: 'event';
      readonly handle: object;
    };
    return this.evidence.execute(headers, source, async (context, discovery) => {
      const result = await this.evidence.apply(context.scope, source, discovery);
      return { inserted: result.inserted, changed: result.changed, pending: result.pending };
    });
  }
}
@Injectable()
export class CurrentDeliveryRecovery extends DeliveryRecoveryFacade {
  constructor(
    private readonly reconciler: DeliveryReconcileUseCase,
    private readonly receipts: DeliveryReceiptUseCase,
  ) {
    super();
  }
  reconcile(
    headers: LocalMutationHeaders,
    messageId: string,
    signal: AbortSignal,
  ): Promise<CurrentDelivery> {
    return this.reconciler.execute(headers, messageId, signal);
  }
  receive(
    headers: LocalMutationHeaders,
    reference: unknown,
    signal: AbortSignal,
  ): Promise<DeliveryReceiptResult> {
    return this.receipts.execute(headers, reference, signal);
  }
}
