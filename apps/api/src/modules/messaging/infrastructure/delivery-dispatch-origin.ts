import { isDeepStrictEqual } from 'node:util';
import type { DeliveryAttemptSnapshot, DispatchReadbackRecord } from '#modules/connections';
import type {
  DeliveryOrigin,
  DeliveryAttempt,
} from '../application/delivery-recovery.repository.js';
import { matchesWorkerDispatchFingerprints } from '../application/outbound-worker-record.js';
import { outboundDispatchRecord } from './outbound-worker-readback.js';

export function deliveryDispatchOrigin(
  input: Readonly<{
    origin: DeliveryOrigin & Readonly<{ outboxId: string }>;
    attempts: readonly DeliveryAttempt[];
    preparedDispatch: unknown;
    initiationCount: number;
  }>,
): DeliveryAttemptSnapshot['dispatchOrigin'] {
  const { origin, attempts, preparedDispatch, initiationCount } = input;
  const attempt = attempts.find((entry) => entry.id === origin.currentAttemptId);
  if (!attempt || initiationCount === 0) return undefined;
  const parsed = outboundDispatchRecord.safeParse(preparedDispatch);
  if (!parsed.success) return undefined;
  const dispatch = parsed.data;
  if (
    !isDeepStrictEqual(dispatch, {
      ...dispatch,
      outboxId: origin.outboxId,
      tenantId: origin.tenantId,
      actorId: origin.actorUserId,
      subjectId: origin.subjectId,
      messageId: origin.messageId,
      accountId: origin.accountId,
      conversationId: origin.conversationId,
      responsibilitySessionId: origin.sessionId,
      subjectVersion: origin.subjectVersion,
      assignmentVersion: origin.assignmentVersion,
      dialogGeneration: origin.dialogGeneration,
      accountGeneration: origin.accountGeneration,
      configVersion: origin.accountConfigVersion,
      attemptId: attempt.id,
      providerKey: attempt.providerKey,
      nativeIdentityFingerprint: attempt.nativeIdentityFingerprint,
    })
  )
    return undefined;
  if (!matchesRevision(dispatch, attempt) || !matchesWorkerDispatchFingerprints(dispatch))
    return undefined;
  return Object.freeze({
    provider: dispatch.provider,
    nativeTarget: Object.freeze(dispatch.nativeTarget),
    nativeTargetFingerprint: dispatch.nativeTargetFingerprint,
    payloadFingerprint: dispatch.payloadFingerprint,
    dispatchAdmissionId: dispatch.dispatchAdmissionId,
    attemptRevision: dispatch.attemptRevision,
  });
}

function matchesRevision(dispatch: DispatchReadbackRecord, attempt: DeliveryAttempt): boolean {
  const revision = dispatch.attemptRevision;
  if (revision === 0 || revision > attempt.revision) return false;
  if (attempt.status === 'sending') return revision === attempt.revision;
  if (attempt.status === 'unknown') return revision < attempt.revision;
  return true;
}
