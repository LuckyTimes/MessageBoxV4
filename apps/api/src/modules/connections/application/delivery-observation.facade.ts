import { Injectable } from '@nestjs/common';
import type { TransactionRequest } from '#platform/database/transaction-runner';
import type { TransactionScope, LockPlan } from '#platform/database/transaction-scope';
import {
  DeliveryObservationUnavailableError,
  type DeliveryAttemptSnapshot,
  type VerifiedDeliveryObservation,
  type VerifiedDeliveryEvent,
  type CheckedDeliveryEvent,
} from '../domain/delivery-observation.js';

/** Messaging validates its own opaque authorization and server-loaded attempt in EACH scope. */
export interface DeliveryAttemptProducer {
  load(scope: TransactionScope, authorization: unknown): Promise<DeliveryAttemptSnapshot>;
}
@Injectable()
export class DeliveryAttemptRegistration {
  private producer: DeliveryAttemptProducer | undefined;
  private sealed = false;
  register(producer: DeliveryAttemptProducer): void {
    if (this.producer !== undefined || this.sealed) throw new DeliveryObservationUnavailableError();
    this.producer = producer;
  }
  load(scope: TransactionScope, authorization: unknown): Promise<DeliveryAttemptSnapshot> {
    this.sealed = true;
    if (this.producer === undefined) throw new DeliveryObservationUnavailableError();
    return this.producer.load(scope, authorization);
  }
}
export interface DeliveryEventPlan {
  readonly tenantId: string;
  readonly accountId: string;
  readonly operationId: string;
  readonly locks: LockPlan;
  /** Candidate discovery metadata only; persistence requires consumeEvent in a fresh scope. */
  readonly event: VerifiedDeliveryEvent;
}
export interface DeliveryObservationPlan {
  readonly snapshot: DeliveryAttemptSnapshot;
  readonly issuerId: string;
  readonly eventId: string;
  readonly externalId: string | null;
  readonly operationId: string;
  /** Minimum locks; Messaging discovers the complete subject set before final admission. */
  readonly locks: LockPlan;
}
/** Handles are private owner evidence, never TransactionScope admission or browser DTOs. */
export abstract class DeliveryObservationFacade {
  /** Private handle metadata only, never permission to persist a fact. */
  abstract planObservation(handle: unknown): DeliveryObservationPlan;
  abstract authenticateEvent(reference: unknown, signal: AbortSignal): Promise<object>;
  abstract planEvent(handle: unknown): DeliveryEventPlan;
  abstract consumeEvent(scope: TransactionScope, handle: unknown): Promise<CheckedDeliveryEvent>;
  /** Owns and closes the preparation transaction before returning a handle. */
  abstract prepare(request: TransactionRequest, ownerAuthorization: unknown): Promise<object>;
  /** Must be called outside every database transaction. No POST or automatic retry. */
  abstract observe(prepared: unknown, signal: AbortSignal): Promise<object>;
  /** Fresh scope and fresh Messaging authorization; consumes the observation once. */
  abstract consume(
    scope: TransactionScope,
    ownerAuthorization: unknown,
    observation: unknown,
  ): Promise<VerifiedDeliveryObservation>;
}
