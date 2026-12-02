import { createHash, randomUUID } from 'node:crypto';
import type { DispatchReadbackRecord, ProviderAccount, HistoryAccount } from '#modules/connections';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { OutboundWorkerRows } from './outbound-worker.repository.js';

export function workerDispatchRecord(
  input: Readonly<{
    rows: OutboundWorkerRows;
    account: ProviderAccount;
    history: HistoryAccount;
    authorityRevision: string;
    payload: import('#modules/connections').DispatchPayload;
  }>,
): DispatchReadbackRecord {
  const { rows, account, history, authorityRevision, payload } = input;
  if (!history.nativeIdentityFingerprint) throw new DatabaseUnavailableError();
  const { nativeTarget, nativeTargetFingerprint } = workerTarget(
    rows,
    history.nativeIdentityFingerprint,
  );
  const prior = rows.committedDispatch;
  const record = Object.freeze({
    protocol: 'messaging-dispatch-readback-v1' as const,
    authorityRevision,
    ...workerOriginalFields(rows),
    conversationId: rows.conversationId,
    chatKind: rows.chatKind,
    nativeTarget,
    nativeTargetFingerprint,
    accountId: rows.seed.accountId,
    provider: rows.provider,
    nativeIdentityFingerprint: history.nativeIdentityFingerprint,
    accountGeneration: rows.accountGeneration,
    configVersion: rows.configVersion,
    resourceRevision: account.resourceRevision,
    ...workerClaimFields(rows, payload),
    attemptState: 'sending' as const,
    dispatchAdmissionId: workerAdmissionId(rows),
    payload,
  });
  if (
    prior?.attemptId === record.attemptId &&
    (prior.nativeTargetFingerprint !== record.nativeTargetFingerprint ||
      prior.payloadFingerprint !== record.payloadFingerprint ||
      prior.providerKey !== record.providerKey)
  )
    throw new DatabaseUnavailableError();
  return record;
}
function originalExpiry(reference: string): string {
  const value: unknown = JSON.parse(reference);
  if (
    typeof value !== 'object' ||
    value === null ||
    !('expiresAt' in value) ||
    typeof value.expiresAt !== 'string' ||
    !Number.isFinite(Date.parse(value.expiresAt))
  )
    throw new DatabaseUnavailableError();
  return value.expiresAt;
}

function workerTarget(
  rows: OutboundWorkerRows,
  fingerprint: string,
): Pick<DispatchReadbackRecord, 'nativeTarget' | 'nativeTargetFingerprint'> {
  const nativeTarget = Object.freeze({
    externalConversationId: rows.externalConversationId,
    externalPeerId: rows.externalPeerId,
    chatKind: rows.chatKind,
  });
  const nativeTargetFingerprint = workerTargetFingerprint({
    tenantId: rows.seed.tenantId,
    accountId: rows.seed.accountId,
    provider: rows.provider,
    nativeIdentityFingerprint: fingerprint,
    accountGeneration: rows.accountGeneration,
    conversationId: rows.conversationId,
    nativeTarget,
  });
  return { nativeTarget, nativeTargetFingerprint };
}

function workerTargetFingerprint(
  record: Pick<
    DispatchReadbackRecord,
    | 'tenantId'
    | 'accountId'
    | 'provider'
    | 'nativeIdentityFingerprint'
    | 'accountGeneration'
    | 'conversationId'
    | 'nativeTarget'
  >,
): string {
  const { nativeTarget } = record;
  return createHash('sha256')
    .update(
      JSON.stringify([
        'messagebox-native-target-v1',
        record.tenantId,
        record.accountId,
        record.provider,
        record.nativeIdentityFingerprint,
        record.accountGeneration,
        record.conversationId,
        nativeTarget.externalConversationId,
        nativeTarget.externalPeerId,
        nativeTarget.chatKind,
      ]),
    )
    .digest('hex');
}

function workerPayloadFingerprint(payload: DispatchReadbackRecord['payload']): string {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

export function matchesWorkerDispatchFingerprints(record: DispatchReadbackRecord): boolean {
  return (
    record.nativeTargetFingerprint === workerTargetFingerprint(record) &&
    record.payloadFingerprint === workerPayloadFingerprint(record.payload)
  );
}

function workerClaimFields(
  rows: OutboundWorkerRows,
  payload: import('#modules/connections').DispatchPayload,
) {
  return {
    outboxId: rows.seed.outboxId,
    messageId: rows.seed.messageId,
    attemptId: rows.claim.attemptId,
    attemptRevision: rows.claim.attemptRevision,
    providerKey: rows.claim.providerKey,
    payloadFingerprint: workerPayloadFingerprint(payload),
    claimId: rows.claim.claimId,
    claimRevision: rows.claim.claimRevision,
    leaseExpiresAt: rows.claim.leaseExpiresAt,
  };
}

function workerOriginalFields(rows: OutboundWorkerRows) {
  return {
    tenantId: rows.seed.tenantId,
    actorId: rows.seed.actorId,
    authorityNotAfter: originalExpiry(rows.seed.reference),
    subjectId: rows.seed.subjectId,
    responsibilitySessionId: rows.sessionId,
    subjectVersion: rows.subjectVersion,
    assignmentVersion: rows.assignmentVersion,
    dialogGeneration: rows.dialogGeneration,
  };
}

function workerAdmissionId(rows: OutboundWorkerRows): string {
  const previous = rows.committedDispatch;
  if (
    previous !== null &&
    previous.claimId === rows.claim.claimId &&
    previous.claimRevision === rows.claim.claimRevision &&
    previous.attemptId === rows.claim.attemptId &&
    previous.attemptRevision === rows.claim.attemptRevision
  )
    return previous.dispatchAdmissionId;
  return randomUUID();
}
