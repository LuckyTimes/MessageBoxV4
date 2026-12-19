import type { DeliveryAttemptSnapshot } from '#modules/connections';
import type { CheckedAccessReadPlan } from '#modules/access';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { DialogCommandIdentity } from '../domain/dialog-command.js';
import type { DeliveryRetryCommand, DeliveryRetryResult } from '../domain/delivery-recovery.js';
import type { DeliveryNote, DeliveryProjection } from '../domain/delivery-observations.js';
import type { OutgoingMessageStatus } from '../domain/outgoing-command.js';
import type {
  CurrentOutgoingOutcome,
  OutgoingOutcomeQuery,
} from './outgoing-command.repository.js';

export interface DeliverySelection {
  readonly messageId: string;
  readonly subjectId: string;
  readonly accountId: string;
  readonly conversationId: string;
  readonly effectiveCutoff: string;
  readonly dialogGeneration: number;
}
export type DeliveryLocation = Pick<
  DeliverySelection,
  'messageId' | 'subjectId' | 'accountId' | 'conversationId'
>;
export interface OriginalDeliveryOutcomeQuery extends OutgoingOutcomeQuery {
  readonly proof: unknown;
  readonly sessionId: string;
  readonly groupId: string;
  readonly assignmentVersion: number;
  readonly dialogGeneration: number;
  readonly accountGeneration: number;
  readonly clientKey: string;
}
export interface DeliveryAttempt {
  readonly id: string;
  readonly providerKey: string;
  readonly status: OutgoingMessageStatus;
  readonly revision: number;
  readonly nativeIdentityFingerprint: string | null;
  readonly externalId: string | null;
  readonly retryable: boolean;
  readonly hasConflict: boolean;
  readonly failureReason: 'provider_failed' | 'account_disconnected' | null;
  readonly projectionDigest: string | null;
  readonly deliveryNote: DeliveryNote | null;
}
export interface DeliveryOrigin {
  readonly tenantId: string;
  readonly intentId: string;
  readonly messageId: string;
  readonly subjectId: string;
  readonly accountId: string;
  readonly conversationId: string;
  readonly actorUserId: string;
  readonly sessionId: string;
  readonly originalGroupId: string;
  readonly subjectVersion: number;
  readonly assignmentVersion: number;
  readonly dialogGeneration: number;
  readonly accountGeneration: number;
  readonly accountConfigVersion: number;
  readonly consentId: string | null;
  readonly consentVersion: number | null;
  readonly consentAuthorityStamp: string | null;
  readonly currentAttemptId: string;
  readonly originalSessionReference: string | null;
}
export interface CurrentDelivery {
  readonly origin: DeliveryOrigin;
  readonly initialAttemptId: string;
  readonly dispatchOrigin: DeliveryAttemptSnapshot['dispatchOrigin'];
  readonly attempts: readonly DeliveryAttempt[];
  readonly projection: DeliveryProjection;
}
export interface AcceptedDeliveryRetry {
  readonly authorization: unknown;
  readonly evidenceReceipt: unknown;
  readonly identity: DialogCommandIdentity;
  readonly command: DeliveryRetryCommand;
  readonly result: DeliveryRetryResult;
  readonly requestHash: string;
  readonly providerKey: string;
  readonly expectedRevision: number;
  readonly changeIntentId: string;
  readonly selection: DeliverySelection;
}
/** Data is not permission: the caller supplies fresh owning authorization in this scope. */
export abstract class DeliveryRecoveryRepository {
  /** Internal server routing metadata only; never a disclosed outcome or content permission. */
  abstract locate(scope: TransactionScope, messageId: string): Promise<DeliveryLocation | null>;
  abstract read(
    scope: TransactionScope,
    readPlan: unknown,
    selection: DeliverySelection,
  ): Promise<CurrentDelivery | null>;
  abstract readOriginal(
    scope: TransactionScope,
    readPlan: unknown,
    query: OriginalDeliveryOutcomeQuery,
  ): Promise<CurrentOutgoingOutcome | null>;
  /** Caller has revalidated original active ownership and current send policy immediately before. */
  abstract retry(
    scope: TransactionScope,
    readPlan: unknown,
    input: AcceptedDeliveryRetry,
  ): Promise<void>;
}

/** Fixed D owning implementation; validates private authorization, never trusts a DTO flag. */
export abstract class DeliveryRetryAuthorization {
  abstract checkedRead(scope: TransactionScope, plan: unknown): Promise<CheckedAccessReadPlan>;
  abstract requireOriginalRead(
    scope: TransactionScope,
    reference: string | null,
    proof: unknown,
  ): Promise<void>;
  abstract authorizeRetry(scope: TransactionScope, input: AcceptedDeliveryRetry): Promise<void>;
}
