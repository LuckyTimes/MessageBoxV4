import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  DeliveryAttemptRegistration,
  type DeliveryEventPlan,
  type DeliveryObservationPlan,
} from '../application/delivery-observation.facade.js';
import type { ProviderAccount } from '../domain/provider-accounts.js';
import { ConnectionFacade } from '../application/provider-accounts.js';
import {
  DeliveryObservationUnavailableError,
  type DeliveryAttemptSnapshot,
  type VerifiedDeliveryObservation,
  type VerifiedDeliveryEvent,
  type CheckedDeliveryEvent,
} from '../domain/delivery-observation.js';

import {
  requiredDeliveryLocks,
  deliveryEventPlan,
  deliveryObservationPlan,
  requireDeliveryPlan,
} from './delivery-observation-planning.js';

import { nativeTargetFingerprint } from './provider-outbound-validation.js';

const uuid = z.uuid().transform((value) => value.toLowerCase());
const counter = z.int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const digest = z.string().regex(/^[0-9a-f]{64}$/u);
const resultText = z
  .string()
  .min(1)
  .refine((value) => value.isWellFormed() && !value.includes('\0'));
const dispatchOriginSchema = z.strictObject({
  provider: z.enum(['telegram', 'whatsapp', 'max']),
  nativeTarget: z.strictObject({
    externalConversationId: resultText,
    externalPeerId: resultText,
    chatKind: z.enum(['direct', 'group', 'channel']),
  }),
  nativeTargetFingerprint: digest,
  payloadFingerprint: digest,
  dispatchAdmissionId: uuid,
  attemptRevision: counter.min(1),
});
const snapshotSchema = z
  .strictObject({
    operationId: uuid,
    purpose: z.enum(['retry', 'reconcile']),
    tenantId: uuid,
    actorId: uuid,
    subjectId: uuid,
    accountId: uuid,
    conversationId: uuid,
    messageId: uuid,
    attemptId: uuid,
    providerKey: uuid,
    nativeIdentityFingerprint: digest,
    accountGeneration: counter,
    attemptRevision: counter,
    commandKey: z.string().min(1).nullable(),
    dispatchOrigin: dispatchOriginSchema.optional(),
  })
  .refine((value) => (value.purpose === 'retry') === (value.commandKey !== null))
  .refine((value) => {
    const origin = value.dispatchOrigin;
    return (
      origin === undefined ||
      (value.purpose === 'reconcile' &&
        origin.attemptRevision <= value.attemptRevision &&
        nativeTargetFingerprint({ ...value, ...origin }) === origin.nativeTargetFingerprint)
    );
  });
const resultSchema = z
  .strictObject({
    snapshot: snapshotSchema,
    issuerId: resultText,
    eventId: resultText,
    externalId: resultText.nullable(),
    outcome: z.enum(['accepted', 'delivered', 'failed']),
    failureReason: z.literal('provider_failed').nullable(),
    failureRetryable: z.boolean(),
    deliverySupported: z.boolean().nullable(),
    deliveryNote: z.enum(['delivery_unsupported', 'delivery_unverified']).nullable(),
  })
  .refine(
    (value) =>
      (value.outcome === 'failed') === (value.failureReason !== null) &&
      (!value.failureRetryable || value.outcome === 'failed') &&
      (value.outcome !== 'delivered' || value.deliverySupported === true),
  );
function sameSnapshot(left: DeliveryAttemptSnapshot, right: DeliveryAttemptSnapshot): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}
function nativeFingerprint(account: ProviderAccount | null): string | null {
  const native = account?.nativeBinding;
  if (!account || !native) return null;
  return createHash('sha256')
    .update(
      JSON.stringify([
        account.provider,
        native.connectorId,
        native.companyId,
        native.nativeAccountId,
        native.profile,
      ]),
    )
    .digest('hex');
}
function matchesSnapshotAccount(
  account: ProviderAccount | null,
  snapshot: DeliveryAttemptSnapshot,
): account is ProviderAccount {
  return (
    account?.tenantId === snapshot.tenantId &&
    account.accountGeneration === snapshot.accountGeneration &&
    (snapshot.dispatchOrigin === undefined ||
      account.provider === snapshot.dispatchOrigin.provider) &&
    nativeFingerprint(account) === snapshot.nativeIdentityFingerprint
  );
}
@Injectable()
export class DeliveryObservationAuthority {
  private readonly prepared = new WeakMap<object, DeliveryAttemptSnapshot>();
  private readonly events = new WeakMap<object, VerifiedDeliveryEvent>();
  private readonly observations = new WeakMap<object, VerifiedDeliveryObservation>();
  constructor(
    private readonly attempts: DeliveryAttemptRegistration,
    private readonly connections: ConnectionFacade,
    private readonly transactions: TransactionRunner,
  ) {}
  async load(
    scope: TransactionScope,
    authorization: unknown,
    phase: 'prepare' | 'apply',
    applyPlan?: DeliveryObservationPlan,
  ): Promise<DeliveryAttemptSnapshot> {
    const parsed = snapshotSchema.safeParse(await this.attempts.load(scope, authorization));
    if (!parsed.success) throw new DeliveryObservationUnavailableError();
    const snapshot = Object.freeze(parsed.data);
    if (snapshot.dispatchOrigin) {
      Object.freeze(snapshot.dispatchOrigin.nativeTarget);
      Object.freeze(snapshot.dispatchOrigin);
    }
    this.requireScope(scope, snapshot, phase, applyPlan);
    await this.requireAccount(scope, snapshot);
    const fresh = snapshotSchema.safeParse(await this.attempts.load(scope, authorization));
    this.requireScope(scope, snapshot, phase, applyPlan);
    if (!fresh.success || !sameSnapshot(snapshot, fresh.data))
      throw new DeliveryObservationUnavailableError();
    return snapshot;
  }
  private requireScope(
    scope: TransactionScope,
    snapshot: DeliveryAttemptSnapshot,
    phase: 'prepare' | 'apply',
    applyPlan?: DeliveryObservationPlan,
  ): void {
    if (scope.operationId !== 'delivery:' + phase + ':' + snapshot.operationId)
      throw new DeliveryObservationUnavailableError();
    const plan = requiredDeliveryLocks(snapshot, phase, applyPlan);
    requireDeliveryPlan(scope, plan, phase === 'apply');
    for (const lock of scope.locks) {
      const binding = this.transactions.assertActive(scope, lock);
      if (binding.tenantId !== snapshot.tenantId || binding.actorId !== snapshot.actorId)
        throw new DeliveryObservationUnavailableError();
    }
  }
  private async requireAccount(scope: TransactionScope, snapshot: DeliveryAttemptSnapshot) {
    const account = await this.connections.findCurrent(scope, snapshot.accountId);
    if (!matchesSnapshotAccount(account, snapshot)) throw new DeliveryObservationUnavailableError();
    if (
      snapshot.purpose === 'retry' &&
      (!account.enabled || account.archived || account.nativeConnected !== true)
    )
      throw new DeliveryObservationUnavailableError();
  }
  afterCommit(snapshot: DeliveryAttemptSnapshot): object {
    const handle = Object.freeze({});
    this.prepared.set(handle, snapshot);
    return handle;
  }
  takePrepared(handle: unknown): DeliveryAttemptSnapshot {
    if (typeof handle !== 'object' || handle === null)
      throw new DeliveryObservationUnavailableError();
    const snapshot = this.prepared.get(handle);
    this.prepared.delete(handle);
    if (!snapshot) throw new DeliveryObservationUnavailableError();
    return snapshot;
  }
  accept(snapshot: DeliveryAttemptSnapshot, raw: unknown): object {
    const parsed = resultSchema.safeParse(raw);
    if (!parsed.success || !sameSnapshot(snapshot, parsed.data.snapshot))
      throw new DeliveryObservationUnavailableError();
    const handle = Object.freeze({});
    this.observations.set(
      handle,
      Object.freeze({
        ...parsed.data,
        snapshot,
        issuerId: 'messagebox:provider-by-key:v1:' + parsed.data.issuerId,
        eventId: snapshot.operationId,
      }),
    );
    return handle;
  }
  private readObservation(handle: unknown): VerifiedDeliveryObservation {
    if (typeof handle !== 'object' || handle === null)
      throw new DeliveryObservationUnavailableError();
    const observation = this.observations.get(handle);
    if (!observation) throw new DeliveryObservationUnavailableError();
    return observation;
  }
  planObservation(handle: unknown): DeliveryObservationPlan {
    return deliveryObservationPlan(this.readObservation(handle));
  }
  async consume(
    scope: TransactionScope,
    authorization: unknown,
    handle: unknown,
  ): Promise<VerifiedDeliveryObservation> {
    const observation = this.readObservation(handle);
    if (typeof handle !== 'object' || handle === null)
      throw new DeliveryObservationUnavailableError();
    this.observations.delete(handle);
    const plan = deliveryObservationPlan(observation);
    const snapshot = await this.load(scope, authorization, 'apply', plan);
    if (!sameSnapshot(snapshot, observation.snapshot))
      throw new DeliveryObservationUnavailableError();
    return observation;
  }
  acceptEvent(event: VerifiedDeliveryEvent): object {
    const handle = Object.freeze({});
    const prefix =
      event.evidenceKind === 'provider_receipt'
        ? 'messagebox:provider-receipt:v1:'
        : 'messagebox:dispatch-no-initiation:v1:';
    this.events.set(handle, Object.freeze({ ...event, issuerId: prefix + event.issuerId }));
    return handle;
  }
  private readEvent(handle: unknown): VerifiedDeliveryEvent {
    if (typeof handle !== 'object' || handle === null)
      throw new DeliveryObservationUnavailableError();
    const event = this.events.get(handle);
    if (!event) throw new DeliveryObservationUnavailableError();
    return event;
  }
  planEvent(handle: unknown): DeliveryEventPlan {
    return deliveryEventPlan(this.readEvent(handle));
  }
  private requireEventScope(scope: TransactionScope, event: VerifiedDeliveryEvent): void {
    const plan = deliveryEventPlan(event);
    if (scope.operationId !== plan.operationId || scope.tenantId !== event.tenantId)
      throw new DeliveryObservationUnavailableError();
    requireDeliveryPlan(scope, plan.locks, true);
    for (const lock of scope.locks) {
      const binding = this.transactions.assertActive(scope, lock);
      if (binding.tenantId !== event.tenantId) throw new DeliveryObservationUnavailableError();
    }
  }
  async consumeEvent(scope: TransactionScope, handle: unknown): Promise<CheckedDeliveryEvent> {
    const event = this.readEvent(handle);
    if (typeof handle !== 'object' || handle === null)
      throw new DeliveryObservationUnavailableError();
    this.events.delete(handle);
    this.requireEventScope(scope, event);
    const account = await this.connections.findCurrent(scope, event.accountId);
    this.requireEventScope(scope, event);
    const current =
      account?.tenantId === event.tenantId &&
      account.accountGeneration === event.accountGeneration &&
      nativeFingerprint(account) === event.nativeIdentityFingerprint;
    return Object.freeze({ event, projection: current ? 'current_origin' : 'historical_pending' });
  }
}
