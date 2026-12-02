import { z } from 'zod';
import { Injectable } from '@nestjs/common';
import { TransactionRunner, type TransactionRequest } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  DeliveryObservationFacade,
  type DeliveryEventPlan,
  type DeliveryObservationPlan,
} from '../application/delivery-observation.facade.js';
import {
  DeliveryObservationTransport,
  DeliveryObservationUnavailableError,
  type VerifiedDeliveryEvent,
  type VerifiedDeliveryObservation,
  type CheckedDeliveryEvent,
} from '../domain/delivery-observation.js';
import { ProviderDeliveryOrigins } from './provider-delivery-origins.js';
import { DeliveryObservationAuthority } from './delivery-observation-authority.js';

const deadlineMs = 2000;
const eventUuid = z.uuid().transform((value) => value.toLowerCase());
const eventCounter = z.int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const eventText = z
  .string()
  .min(1)
  .refine((value) => value.isWellFormed() && !value.includes('\0'));
const eventSchema = z.strictObject({
  tenantId: eventUuid,
  accountId: eventUuid,
  nativeIdentityFingerprint: z.string().regex(/^[0-9a-f]{64}$/u),
  accountGeneration: eventCounter,
  conversationId: eventUuid,
  providerKey: eventUuid.nullable(),
  externalId: eventText.nullable(),
  issuerId: eventText,
  eventId: eventText,
  evidenceKind: z.enum(['provider_receipt', 'dispatch_no_initiation']),
  messageId: eventUuid.nullable(),
  attemptId: eventUuid.nullable(),
  attemptRevision: eventCounter.nullable(),
  outcome: z.enum(['accepted', 'delivered', 'failed']),
  failureReason: z.enum(['provider_failed', 'account_disconnected']).nullable(),
  failureRetryable: z.boolean(),
  deliverySupported: z.boolean().nullable(),
  deliveryNote: z.enum(['delivery_unsupported', 'delivery_unverified']).nullable(),
});
function validOutcome(event: VerifiedDeliveryEvent): boolean {
  return (
    (event.providerKey !== null || event.externalId !== null) &&
    (event.outcome === 'failed') === (event.failureReason !== null) &&
    (!event.failureRetryable || event.outcome === 'failed') &&
    (event.outcome !== 'delivered' || event.deliverySupported === true)
  );
}
function validEvidence(event: VerifiedDeliveryEvent): boolean {
  if (event.evidenceKind === 'provider_receipt')
    return (
      event.failureReason !== 'account_disconnected' &&
      event.messageId === null &&
      event.attemptId === null
    );
  return (
    event.providerKey !== null &&
    event.messageId !== null &&
    event.attemptId !== null &&
    event.attemptRevision !== null &&
    event.outcome === 'failed' &&
    event.failureReason === 'account_disconnected' &&
    event.failureRetryable
  );
}
function parseEvent(value: unknown): VerifiedDeliveryEvent {
  const parsed = eventSchema.safeParse(value);
  if (!parsed.success || !validOutcome(parsed.data) || !validEvidence(parsed.data))
    throw new DeliveryObservationUnavailableError();
  return Object.freeze(parsed.data);
}

@Injectable()
export class CurrentDeliveryObservations extends DeliveryObservationFacade {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly authority: DeliveryObservationAuthority,
    private readonly transport: DeliveryObservationTransport,
    private readonly origins: ProviderDeliveryOrigins,
  ) {
    super();
  }
  async prepare(request: TransactionRequest, authorization: unknown): Promise<object> {
    const captured: TransactionRequest = Object.freeze({
      ...request,
      dbOnlyAttempts: 1,
      locks: Object.freeze(request.locks.map((lock) => Object.freeze({ ...lock }))),
    });
    const snapshot = await this.transactions.run(captured, async (scope) => {
      const current = await this.authority.load(scope, authorization, 'prepare');
      await this.origins.prepare(scope, current);
      return current;
    });
    // Successful run has committed and closed; rollback/unknown commit cannot mint a handle.
    return this.authority.afterCommit(snapshot);
  }
  async observe(prepared: unknown, signal: AbortSignal): Promise<object> {
    const snapshot = this.authority.takePrepared(prepared);
    const result = await this.runTransport(
      (active) => this.transport.lookup(snapshot, active),
      signal,
    );
    if (signal.aborted) throw new DeliveryObservationUnavailableError();
    return this.authority.accept(snapshot, result);
  }
  planObservation(handle: unknown): DeliveryObservationPlan {
    return this.authority.planObservation(handle);
  }
  consume(
    scope: TransactionScope,
    authorization: unknown,
    observation: unknown,
  ): Promise<VerifiedDeliveryObservation> {
    return this.authority.consume(scope, authorization, observation);
  }
  async authenticateEvent(reference: unknown, signal: AbortSignal): Promise<object> {
    const result = await this.runTransport(
      (active) => this.transport.verifyEvent(reference, active),
      signal,
    );
    if (signal.aborted) throw new DeliveryObservationUnavailableError();
    return this.authority.acceptEvent(parseEvent(result));
  }
  planEvent(handle: unknown): DeliveryEventPlan {
    return this.authority.planEvent(handle);
  }
  consumeEvent(scope: TransactionScope, handle: unknown): Promise<CheckedDeliveryEvent> {
    return this.authority.consumeEvent(scope, handle);
  }
  private async runTransport(
    operation: (signal: AbortSignal) => Promise<unknown>,
    signal: AbortSignal,
  ): Promise<unknown> {
    if (signal.aborted) throw new DeliveryObservationUnavailableError();
    const controller = new AbortController();
    const cancel = (): void => {
      controller.abort();
    };
    signal.addEventListener('abort', cancel, { once: true });
    let rejectDeadline: () => void = () => undefined;
    const stopped = new Promise<never>((_resolve, reject) => {
      rejectDeadline = (): void => {
        reject(new DeliveryObservationUnavailableError());
      };
      controller.signal.addEventListener('abort', rejectDeadline, { once: true });
    });
    const timer = setTimeout(cancel, deadlineMs);
    try {
      return await Promise.race([operation(controller.signal), stopped]);
    } catch {
      throw new DeliveryObservationUnavailableError();
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      controller.signal.removeEventListener('abort', rejectDeadline);
      controller.abort();
    }
  }
}
