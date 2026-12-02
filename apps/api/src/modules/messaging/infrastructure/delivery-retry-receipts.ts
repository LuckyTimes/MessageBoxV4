import type { DeliveryAttemptSnapshot, VerifiedDeliveryObservation } from '#modules/connections';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  AcceptedDeliveryRetry,
  CurrentDelivery,
} from '../application/delivery-recovery.repository.js';
import type { AdmittedRetryEvidence } from '../application/delivery-observations.js';
import { DeliveryEvidenceUnavailableError } from '../domain/delivery-recovery.js';
import type { CorrelationRow } from './delivery-observation-correlation.js';

interface RetryReceipt {
  readonly scope: TransactionScope;
  readonly snapshot: Pick<
    DeliveryAttemptSnapshot,
    | 'tenantId'
    | 'actorId'
    | 'subjectId'
    | 'accountId'
    | 'conversationId'
    | 'messageId'
    | 'attemptId'
    | 'providerKey'
    | 'nativeIdentityFingerprint'
    | 'accountGeneration'
    | 'commandKey'
  >;
  readonly revision: number;
}
/** Per-adapter private registry; a separately created store cannot mint a valid handle for it. */
export class DeliveryRetryReceipts {
  private readonly receipts = new WeakMap<object, RetryReceipt>();
  issueLookup(
    scope: TransactionScope,
    lookup: VerifiedDeliveryObservation | null,
    revisions: ReadonlyMap<string, number>,
  ): object | null {
    if (
      lookup?.outcome !== 'failed' ||
      !lookup.failureRetryable ||
      lookup.snapshot.purpose !== 'retry'
    )
      return null;
    const revision = revisions.get(lookup.snapshot.attemptId);
    if (revision === undefined) return null;
    const handle = Object.freeze({});
    this.receipts.set(handle, { scope, snapshot: lookup.snapshot, revision });
    return handle;
  }
  take(
    scope: TransactionScope,
    input: AcceptedDeliveryRetry,
    current: CurrentDelivery,
  ): AdmittedRetryEvidence {
    const expected = current.attempts.find(
      (attempt) => attempt.id === input.command.expectedAttemptId,
    );
    if (!expected) throw new DeliveryEvidenceUnavailableError();
    const handle = input.evidenceReceipt;
    if (typeof handle !== 'object' || handle === null) throw new DeliveryEvidenceUnavailableError();
    const receipt = this.receipts.get(handle);
    this.receipts.delete(handle);
    if (receipt?.scope !== scope || receipt.revision !== expected.revision)
      throw new DeliveryEvidenceUnavailableError();
    this.requireRoute(receipt.snapshot, scope, input);
    this.requireAttempt(receipt.snapshot, current, expected);
    const bound = receipt.snapshot;
    return {
      revision: receipt.revision,
      nativeIdentityFingerprint: bound.nativeIdentityFingerprint,
    };
  }
  private requireRoute(
    bound: RetryReceipt['snapshot'],
    scope: TransactionScope,
    input: AcceptedDeliveryRetry,
  ): void {
    if (
      bound.tenantId !== scope.tenantId ||
      bound.actorId !== input.identity.actorUserId ||
      bound.subjectId !== input.command.subjectId ||
      bound.accountId !== input.command.accountId ||
      bound.conversationId !== input.command.conversationId ||
      bound.commandKey !== input.identity.clientKey ||
      bound.messageId !== input.command.messageId
    )
      throw new DeliveryEvidenceUnavailableError();
  }
  private requireAttempt(
    bound: RetryReceipt['snapshot'],
    current: CurrentDelivery,
    expected: CurrentDelivery['attempts'][number],
  ): void {
    if (
      bound.accountGeneration !== current.origin.accountGeneration ||
      bound.attemptId !== expected.id ||
      bound.providerKey !== expected.providerKey ||
      bound.nativeIdentityFingerprint !== expected.nativeIdentityFingerprint
    )
      throw new DeliveryEvidenceUnavailableError();
  }
  issueNoInitiation(
    scope: TransactionScope,
    input: AcceptedDeliveryRetry,
    current: CurrentDelivery,
    row: CorrelationRow,
  ): AdmittedRetryEvidence {
    if (row.attempt.nativeIdentityFingerprint === null)
      throw new DeliveryEvidenceUnavailableError();
    const handle = Object.freeze({});
    this.receipts.set(handle, {
      scope,
      revision: row.attempt.revision,
      snapshot: {
        tenantId: scope.tenantId,
        actorId: input.identity.actorUserId,
        subjectId: current.origin.subjectId,
        accountId: current.origin.accountId,
        conversationId: current.origin.conversationId,
        messageId: current.origin.messageId,
        attemptId: row.attempt.id,
        providerKey: row.attempt.providerKey,
        nativeIdentityFingerprint: row.attempt.nativeIdentityFingerprint,
        accountGeneration: current.origin.accountGeneration,
        commandKey: input.identity.clientKey,
      },
    });
    return this.take(scope, { ...input, evidenceReceipt: handle }, current);
  }
}
