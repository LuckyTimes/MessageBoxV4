import { isDeepStrictEqual } from 'node:util';
import { Injectable } from '@nestjs/common';
import type { DeliveryAttemptSnapshot, DispatchReadbackRecord } from '#modules/connections';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { OutboundClaim } from '../domain/outbound-outbox.js';
import {
  OutboundWorkerRepository,
  type OutboundWorkerRecoveryRows,
  type OutboundWorkerSeed,
} from './outbound-worker.repository.js';
import { OutboundWorkerPolicy, type OutboundWorkerPermission } from './outbound-worker-policy.js';

interface Grant {
  readonly seed: OutboundWorkerSeed;
  readonly proof: object;
  readonly claim: OutboundClaim;
  readonly expected: DeliveryAttemptSnapshot;
  scope: TransactionScope | null;
  permission?: OutboundWorkerPermission;
}
@Injectable()
export class OutboundWorkerLookupAuthority {
  private readonly grants = new WeakMap<object, Grant>();
  private readonly originals = new WeakMap<
    DeliveryAttemptSnapshot,
    Readonly<{
      dispatch: DispatchReadbackRecord;
      archiveFingerprint: string | undefined;
    }>
  >();
  constructor(
    private readonly repository: OutboundWorkerRepository,
    private readonly policy: OutboundWorkerPolicy,
  ) {}
  async snapshot(
    scope: TransactionScope,
    seed: OutboundWorkerSeed,
    proof: object,
    operationId: string,
  ): Promise<DeliveryAttemptSnapshot> {
    const rows = await this.repository.loadReconciliation(scope, seed);
    const { snapshot, dispatch } = await this.current(scope, rows, proof, operationId);
    this.originals.set(snapshot, {
      dispatch,
      archiveFingerprint: rows.archiveAdmission?.fingerprint,
    });
    return snapshot;
  }

  private async current(
    scope: TransactionScope,
    rows: OutboundWorkerRecoveryRows,
    proof: object,
    operationId: string,
  ) {
    const permission = await this.policy.authorizeReconciliation(scope, proof, rows);
    const dispatch = rows.originalDispatch;
    if (dispatch === null) throw new DatabaseUnavailableError();
    await this.policy.revalidate(scope, permission);
    const snapshot = Object.freeze({
      operationId,
      purpose: 'reconcile' as const,
      tenantId: dispatch.tenantId,
      actorId: dispatch.actorId,
      subjectId: dispatch.subjectId,
      accountId: dispatch.accountId,
      conversationId: dispatch.conversationId,
      messageId: dispatch.messageId,
      attemptId: dispatch.attemptId,
      providerKey: dispatch.providerKey,
      nativeIdentityFingerprint: dispatch.nativeIdentityFingerprint,
      accountGeneration: dispatch.accountGeneration,
      attemptRevision: rows.claim.attemptRevision,
      commandKey: null,
      dispatchOrigin: Object.freeze({
        provider: dispatch.provider,
        nativeTarget: Object.freeze({ ...dispatch.nativeTarget }),
        nativeTargetFingerprint: dispatch.nativeTargetFingerprint,
        payloadFingerprint: dispatch.payloadFingerprint,
        dispatchAdmissionId: dispatch.dispatchAdmissionId,
        attemptRevision: dispatch.attemptRevision,
      }),
    });
    return { snapshot, dispatch, permission };
  }

  authorization(
    seed: OutboundWorkerSeed,
    proof: object,
    claim: OutboundClaim,
    expected: DeliveryAttemptSnapshot,
  ): object {
    const grant = Object.freeze({});
    this.grants.set(grant, { seed, proof, claim, expected, scope: null });
    return grant;
  }
  owns(value: unknown): boolean {
    return typeof value === 'object' && value !== null && this.grants.has(value);
  }
  async load(scope: TransactionScope, authorization: unknown): Promise<DeliveryAttemptSnapshot> {
    const grant = this.grant(scope, authorization);
    const rows = await this.repository.loadReconciliation(scope, grant.seed);
    const original = this.originals.get(grant.expected);
    if (
      !original ||
      !isDeepStrictEqual(rows.originalDispatch, original.dispatch) ||
      rows.claim.claimId !== grant.claim.claimId ||
      rows.claim.claimRevision !== grant.claim.claimRevision ||
      rows.archiveAdmission?.fingerprint !== original.archiveFingerprint
    )
      throw new DatabaseUnavailableError();
    requireReconciliationClaim(rows.claim, grant.claim);
    const current = await this.current(scope, rows, grant.proof, grant.expected.operationId);
    if (!isDeepStrictEqual(current.snapshot, grant.expected)) throw new DatabaseUnavailableError();
    grant.permission = current.permission;
    return current.snapshot;
  }
  private grant(scope: TransactionScope, authorization: unknown): Grant {
    if (typeof authorization !== 'object' || authorization === null)
      throw new DatabaseUnavailableError();
    const grant = this.grants.get(authorization);
    if (!grant || (grant.scope !== null && grant.scope !== scope))
      throw new DatabaseUnavailableError();
    grant.scope = scope;
    return grant;
  }

  async revalidate(scope: TransactionScope, authorization: object): Promise<void> {
    const grant = this.grants.get(authorization);
    if (grant?.scope !== scope || !grant.permission) throw new DatabaseUnavailableError();
    await this.policy.revalidate(scope, grant.permission);
  }
}

function requireReconciliationClaim(current: OutboundClaim, expected: OutboundClaim): void {
  if (
    expected.action !== 'reconcile' ||
    current.attemptId !== expected.attemptId ||
    current.attemptRevision !== expected.attemptRevision ||
    current.providerKey !== expected.providerKey ||
    Date.parse(current.leaseExpiresAt) !== Date.parse(expected.leaseExpiresAt)
  )
    throw new DatabaseUnavailableError();
}
