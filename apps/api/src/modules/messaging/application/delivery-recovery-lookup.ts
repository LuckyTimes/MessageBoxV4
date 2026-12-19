import { PrivateDeliveryCredentials } from './private-delivery-credentials.js';
import { Injectable } from '@nestjs/common';
import { DeliveryObservationFacade, type DeliveryAttemptSnapshot } from '#modules/connections';
import { LocalMutationSessionFacade, type LocalMutationHeaders } from '#modules/identity';
import {
  DeliveryEvidenceUnavailableError,
  type DeliveryRetryCommand,
} from '../domain/delivery-recovery.js';
import { DeliveryAttemptOwner } from './delivery-attempt-owner.js';
import { deliveryMessageLocks } from './delivery-recovery-planning.js';
import type { DeliveryScopeContext } from './delivery-recovery-scope.js';

function isCabinetRequest({ authorization }: LocalMutationHeaders): boolean {
  return typeof authorization === 'string' && authorization.startsWith('Bearer mbs1.');
}

@Injectable()
export class DeliveryRecoveryLookup {
  constructor(
    private readonly mutations: LocalMutationSessionFacade,
    private readonly observations: DeliveryObservationFacade,
    private readonly owner: DeliveryAttemptOwner,
    private readonly credentials: PrivateDeliveryCredentials,
  ) {}
  async observe(
    headers: LocalMutationHeaders,
    expected: DeliveryAttemptSnapshot,
    command: DeliveryRetryCommand | null,
    signal: AbortSignal,
  ): Promise<object> {
    const session = isCabinetRequest(headers)
      ? await this.credentials.integration(headers, true)
      : undefined;
    const intent = session ? null : await this.mutations.prepare(headers, signal);
    let prepared: object;
    try {
      const binding = session?.binding ?? this.mutations.resolve(intent);
      const proof = session?.proof ?? this.mutations.proof(intent);
      if (binding.tenantId !== expected.tenantId || binding.actorId !== expected.actorId)
        throw new DeliveryEvidenceUnavailableError();
      const authorization = this.owner.authorization({
        proof,
        binding,
        intent,
        scope: null,
        expected,
        command,
      });
      prepared = await this.observations.prepare(
        {
          admission: proof,
          operationId: 'delivery:prepare:' + expected.operationId,
          locks: deliveryMessageLocks(binding, expected, command, false),
          dbOnlyAttempts: 1,
          signal,
        },
        authorization,
      );
    } finally {
      if (intent) this.mutations.finish(intent);
    }
    // prepare resolves only after COMMIT and scope closure; external I/O is never inside run().
    return this.observations.observe(prepared, signal);
  }
  authorization(
    context: DeliveryScopeContext,
    expected: DeliveryAttemptSnapshot,
    command: DeliveryRetryCommand | null,
  ): object {
    return this.owner.authorization({
      ...context,
      intent: null,
      expected,
      command,
    });
  }
}
