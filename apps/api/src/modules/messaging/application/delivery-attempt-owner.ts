import { Injectable, type OnModuleInit } from '@nestjs/common';
import {
  DeliveryAttemptRegistration,
  type DeliveryAttemptProducer,
  type DeliveryAttemptSnapshot,
} from '#modules/connections';
import { LocalMutationSessionFacade } from '#modules/identity';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import {
  DeliveryEvidenceUnavailableError,
  type DeliveryRetryCommand,
} from '../domain/delivery-recovery.js';
import type { CurrentDelivery } from './delivery-recovery.repository.js';
import { DeliveryRecoveryOperation } from './delivery-recovery-operation.js';

export interface LookupAuthorizationInput {
  readonly proof: unknown;
  readonly binding: TrustedTenantBinding;
  readonly intent: object | null;
  readonly scope: TransactionScope | null;
  readonly expected: DeliveryAttemptSnapshot;
  readonly command: DeliveryRetryCommand | null;
}
interface LookupAuthorization extends LookupAuthorizationInput {
  activeScope: TransactionScope | null;
}
export function deliveryAttemptSnapshot(
  current: CurrentDelivery,
  binding: TrustedTenantBinding,
  operationId: string,
  command: DeliveryRetryCommand | null,
): DeliveryAttemptSnapshot {
  const attempt = current.attempts.find((entry) => entry.id === current.origin.currentAttemptId);
  if (!attempt?.nativeIdentityFingerprint) throw new DeliveryEvidenceUnavailableError();
  if ((attempt.status === 'sending' || attempt.status === 'unknown') && !current.dispatchOrigin)
    throw new DeliveryEvidenceUnavailableError();
  return Object.freeze({
    operationId,
    purpose: command === null ? 'reconcile' : 'retry',
    tenantId: binding.tenantId,
    actorId: binding.actorId,
    subjectId: current.origin.subjectId,
    accountId: current.origin.accountId,
    conversationId: current.origin.conversationId,
    messageId: current.origin.messageId,
    attemptId: attempt.id,
    providerKey: attempt.providerKey,
    nativeIdentityFingerprint: attempt.nativeIdentityFingerprint,
    accountGeneration: current.origin.accountGeneration,
    attemptRevision: attempt.revision,
    commandKey: command?.idempotencyKey ?? null,
    ...(command === null ? { dispatchOrigin: current.dispatchOrigin } : {}),
  });
}
/** Registered once by composition; each load uses real server rows and fresh owning permission. */
@Injectable()
export class DeliveryAttemptOwner implements DeliveryAttemptProducer, OnModuleInit {
  private worker: (DeliveryAttemptProducer & { owns(value: unknown): boolean }) | undefined;
  registerWorker(worker: DeliveryAttemptProducer & { owns(value: unknown): boolean }): void {
    if (this.worker) throw new DeliveryEvidenceUnavailableError();
    this.worker = worker;
  }
  private readonly grants = new WeakMap<object, LookupAuthorization>();
  constructor(
    private readonly operation: DeliveryRecoveryOperation,
    private readonly mutations: LocalMutationSessionFacade,
    private readonly registration: DeliveryAttemptRegistration,
  ) {}
  onModuleInit(): void {
    this.registration.register(this);
  }
  authorization(input: LookupAuthorizationInput): object {
    const handle = Object.freeze({});
    this.grants.set(handle, { ...input, activeScope: input.scope });
    return handle;
  }
  async load(scope: TransactionScope, authorization: unknown): Promise<DeliveryAttemptSnapshot> {
    if (this.worker?.owns(authorization)) return this.worker.load(scope, authorization);
    if (typeof authorization !== 'object' || authorization === null)
      throw new DeliveryEvidenceUnavailableError();
    const grant = this.grants.get(authorization);
    if (!grant || (grant.activeScope !== null && grant.activeScope !== scope))
      throw new DeliveryEvidenceUnavailableError();
    grant.activeScope = scope;
    const context = { scope, proof: grant.proof, binding: grant.binding };
    const loaded = await this.operation.read(context, grant.expected, grant.command);
    await this.operation.requireOriginalMutation(context, loaded.current);
    const snapshot = deliveryAttemptSnapshot(
      loaded.current,
      grant.binding,
      grant.expected.operationId,
      grant.command,
    );
    if (JSON.stringify(snapshot) !== JSON.stringify(grant.expected))
      throw new DeliveryEvidenceUnavailableError();
    if (grant.intent !== null) await this.mutations.revalidate(scope, grant.intent);
    return snapshot;
  }
}
