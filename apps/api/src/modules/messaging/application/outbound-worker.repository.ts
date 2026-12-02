import { isDeepStrictEqual } from 'node:util';
import { matchesWorkerDispatchFingerprints } from './outbound-worker-record.js';
import { OutboundOutboxRepository } from './outbound-outbox.js';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { OriginalSessionReconciliationIssuer } from '#modules/access';
import type { DispatchReadbackRecord, CheckedDispatchOutcome } from '#modules/connections';
import type { OutboundClaim, OutboundSelection } from '../domain/outbound-outbox.js';

export interface OutboundWorkerSeed extends OutboundSelection {
  readonly tenantId: string;
  readonly actorId: string;
  readonly reference: string;
  readonly accountIds: readonly string[];
  readonly attemptId: string;
}
export interface OutboundWorkerRows {
  readonly seed: OutboundWorkerSeed;
  readonly conversationId: string;
  readonly sessionId: string;
  readonly subjectVersion: number;
  readonly assignmentVersion: number;
  readonly dialogGeneration: number;
  readonly accountGeneration: number;
  readonly configVersion: number;
  readonly provider: 'telegram' | 'whatsapp' | 'max';
  readonly externalConversationId: string;
  readonly externalPeerId: string;
  readonly chatKind: 'direct' | 'group' | 'channel';
  readonly text: string | null;
  readonly attachmentIds: readonly string[];
  readonly commandKey: string;
  readonly consent: Readonly<{ id: string; version: number }> | null;
  readonly requestHash: string;
  readonly nativeIdentityFingerprint: string | null;
  readonly claim: OutboundClaim;
  readonly status: 'queued' | 'sending' | 'unknown';
  readonly committedDispatch: DispatchReadbackRecord | null;
}
export interface OutboundWorkerRecoveryRows extends OutboundWorkerRows {
  readonly originalDispatch: DispatchReadbackRecord | null;
  readonly archiveAdmission: Readonly<{ proof: object; fingerprint: string }> | null;
}
export abstract class OutboundWorkerRepository extends OutboundOutboxRepository {
  abstract bindIssuer(issuer: OriginalSessionReconciliationIssuer): void;
  abstract loadReconciliation(
    scope: TransactionScope,
    seed: OutboundWorkerSeed,
  ): Promise<OutboundWorkerRecoveryRows>;
  abstract plan(scope: TransactionScope, seed: OutboundWorkerSeed): Promise<OutboundWorkerSeed>;
  abstract load(scope: TransactionScope, seed: OutboundWorkerSeed): Promise<OutboundWorkerRows>;
  abstract bind(scope: TransactionScope, record: DispatchReadbackRecord): Promise<void>;
  abstract defer(
    scope: TransactionScope,
    record: DispatchReadbackRecord,
    reason: string,
  ): Promise<void>;
  abstract finish(
    scope: TransactionScope,
    record: DispatchReadbackRecord,
    outcome: CheckedDispatchOutcome['result'],
  ): Promise<void>;
}

export function reconciliationDispatch(rows: OutboundWorkerRows): DispatchReadbackRecord | null {
  const { seed, claim, committedDispatch: dispatch } = rows;
  if (
    dispatch === null ||
    claim.action !== 'reconcile' ||
    claim.initiationCount === 0 ||
    !matchesDispatchRevision(rows, dispatch)
  )
    return null;
  const expected = {
    ...dispatch,
    tenantId: seed.tenantId,
    actorId: seed.actorId,
    subjectId: seed.subjectId,
    accountId: seed.accountId,
    messageId: seed.messageId,
    outboxId: seed.outboxId,
    conversationId: rows.conversationId,
    responsibilitySessionId: rows.sessionId,
    subjectVersion: rows.subjectVersion,
    assignmentVersion: rows.assignmentVersion,
    dialogGeneration: rows.dialogGeneration,
    accountGeneration: rows.accountGeneration,
    configVersion: rows.configVersion,
    attemptId: claim.attemptId,
    providerKey: claim.providerKey,
    nativeIdentityFingerprint: rows.nativeIdentityFingerprint,
  };
  return isDeepStrictEqual(dispatch, expected) &&
    matchesWorkerDispatchFingerprints(dispatch) &&
    matchesDispatchPayload(rows, dispatch)
    ? dispatch
    : null;
}

function matchesDispatchRevision(
  rows: OutboundWorkerRows,
  dispatch: DispatchReadbackRecord,
): boolean {
  const { claim } = rows;
  if (
    dispatch.claimId === claim.claimId ||
    dispatch.claimRevision === 0 ||
    dispatch.claimRevision >= claim.claimRevision ||
    dispatch.attemptRevision === 0
  )
    return false;
  const revision = claim.attemptRevision;
  return rows.status === 'sending'
    ? dispatch.attemptRevision === revision
    : rows.status === 'unknown' && dispatch.attemptRevision < revision;
}

function matchesDispatchPayload(
  rows: OutboundWorkerRows,
  dispatch: DispatchReadbackRecord,
): boolean {
  const { payload } = dispatch;
  if (payload.text !== rows.text) return false;
  return payload.operation === 'message.text'
    ? rows.attachmentIds.length === 0
    : payload.messageAttachmentId === rows.attachmentIds[0];
}

export function matchesCurrentDispatchTarget(
  rows: OutboundWorkerRows,
  dispatch: DispatchReadbackRecord,
): boolean {
  const { nativeTarget } = dispatch;
  return (
    dispatch.provider === rows.provider &&
    dispatch.chatKind === rows.chatKind &&
    nativeTarget.chatKind === rows.chatKind &&
    nativeTarget.externalConversationId === rows.externalConversationId &&
    nativeTarget.externalPeerId === rows.externalPeerId
  );
}
