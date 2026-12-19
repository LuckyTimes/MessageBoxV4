import { z } from 'zod';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { requireWorkerPayload } from '../application/outbound-worker-payload.js';
import type {
  OutboundWorkerSeed,
  OutboundWorkerRows,
} from '../application/outbound-worker.repository.js';

const counter = z.coerce.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
export const outboundReadbackRow = z.object({
  tenantId: z.uuid(),
  actorId: z.uuid(),
  outboxId: z.uuid(),
  subjectId: z.uuid(),
  accountId: z.uuid(),
  messageId: z.uuid(),
  conversationId: z.uuid(),
  sessionId: z.uuid(),
  reference: z.string(),
  commandKey: z.string(),
  intentId: z.uuid(),
  subjectVersion: counter,
  assignmentVersion: counter,
  dialogGeneration: counter,
  accountGeneration: counter,
  configVersion: counter,
  claimId: z.uuid(),
  claimRevision: counter,
  attemptId: z.uuid(),
  attemptRevision: counter,
  providerKey: z.uuid(),
  initiationCount: counter,
  claimedAt: z.string(),
  leaseExpiresAt: z.string(),
  status: z.enum(['queued', 'sending', 'unknown']),
  messageStatus: z.string(),
  externalConversationId: z.string().min(1),
  chatKind: z.enum(['direct', 'group', 'channel']),
  identity: z.object({
    messenger: z.enum(['telegram', 'whatsapp', 'max']),
    external_peer_id: z.string().min(1),
  }),
  author: z.object({ kind: z.literal('user'), user_id: z.uuid() }),
  text: z.string().nullable(),
  consentId: z.uuid().nullable(),
  consentVersion: counter.nullable(),
  attachmentIds: z.array(z.uuid()).max(1),
  nativeIdentityFingerprint: z
    .string()
    .regex(/^[a-f0-9]{64}$/u)
    .nullable(),
  requestHash: z.string().regex(/^[a-f0-9]{64}$/u),
  result: z.object({
    kind: z.literal('outgoing'),
    subjectId: z.uuid(),
    subjectVersion: counter,
    intentId: z.uuid(),
    messageId: z.uuid(),
    initialAttemptId: z.uuid(),
  }),
  resultId: z.uuid(),
  initialProviderKey: z.uuid(),
  initialMessageId: z.uuid(),
  accountIds: z.array(z.uuid()),
  committedDispatch: z.unknown().nullable(),
});
export function restoreWorkerRows(value: unknown, seed: OutboundWorkerSeed): OutboundWorkerRows {
  const row = outboundReadbackRow.parse(value);
  requireWorkerPairing(row, seed);
  const rows = Object.freeze({
    seed,
    conversationId: row.conversationId,
    sessionId: row.sessionId,
    subjectVersion: row.subjectVersion,
    assignmentVersion: row.assignmentVersion,
    dialogGeneration: row.dialogGeneration,
    accountGeneration: row.accountGeneration,
    configVersion: row.configVersion,
    provider: row.identity.messenger,
    externalConversationId: row.externalConversationId,
    externalPeerId: row.identity.external_peer_id,
    chatKind: row.chatKind,
    text: row.text,
    attachmentIds: row.attachmentIds,
    commandKey: row.commandKey,
    consent:
      row.consentId && row.consentVersion !== null
        ? { id: row.consentId, version: row.consentVersion }
        : null,
    requestHash: row.requestHash,
    nativeIdentityFingerprint: row.nativeIdentityFingerprint,
    status: row.status,
    claim: workerClaim(row, seed),
    committedDispatch:
      row.committedDispatch === null ? null : outboundDispatchRecord.parse(row.committedDispatch),
  });
  const bound = rows.committedDispatch?.payload;
  if (rows.attachmentIds.length === 0) requireWorkerPayload(rows, []);
  else if (bound && bound.operation !== 'message.text')
    requireWorkerPayload(rows, [bound.attachmentId]);
  return rows;
}
export const outboundDispatchRecord = z.strictObject({
  protocol: z.literal('messaging-dispatch-readback-v1'),
  tenantId: z.uuid(),
  actorId: z.uuid(),
  authorityRevision: z.string().regex(/^[a-f0-9]{64}$/u),
  authorityNotAfter: z.string().nullable(),
  subjectId: z.uuid(),
  conversationId: z.uuid(),
  chatKind: z.enum(['direct', 'group', 'channel']),
  nativeTarget: z.strictObject({
    externalConversationId: z.string(),
    externalPeerId: z.string(),
    chatKind: z.enum(['direct', 'group', 'channel']),
  }),
  nativeTargetFingerprint: z.string(),
  responsibilitySessionId: z.uuid(),
  subjectVersion: counter,
  assignmentVersion: counter,
  dialogGeneration: counter,
  accountId: z.uuid(),
  provider: z.enum(['telegram', 'whatsapp', 'max']),
  nativeIdentityFingerprint: z.string(),
  accountGeneration: counter,
  configVersion: counter,
  resourceRevision: counter,
  outboxId: z.uuid(),
  messageId: z.uuid(),
  attemptId: z.uuid(),
  attemptRevision: counter,
  providerKey: z.uuid(),
  payloadFingerprint: z.string(),
  claimId: z.uuid(),
  claimRevision: counter,
  leaseExpiresAt: z.string(),
  attemptState: z.literal('sending'),
  dispatchAdmissionId: z.uuid(),
  payload: z.discriminatedUnion('operation', [
    z.strictObject({ operation: z.literal('message.text'), text: z.string() }),
    z.strictObject({
      operation: z.literal('message.document'),
      text: z.string().nullable(),
      attachmentId: z.uuid(),
      messageAttachmentId: z.uuid(),
      sha256: z.string(),
      bytes: counter,
      durationSeconds: z.number().nullable(),
      mimeType: z.string(),
    }),
    z.strictObject({
      operation: z.literal('message.voice'),
      text: z.string().nullable(),
      attachmentId: z.uuid(),
      messageAttachmentId: z.uuid(),
      sha256: z.string(),
      bytes: counter,
      durationSeconds: z.number().nullable(),
      mimeType: z.string(),
    }),
  ]),
});
function requireWorkerPairing(row: z.output<typeof outboundReadbackRow>, seed: OutboundWorkerSeed) {
  const expected = [
    seed.tenantId,
    seed.actorId,
    seed.outboxId,
    seed.subjectId,
    seed.accountId,
    seed.messageId,
    seed.reference,
    seed.attemptId,
  ];
  const actual = [
    row.tenantId,
    row.actorId,
    row.outboxId,
    row.subjectId,
    row.accountId,
    row.messageId,
    row.reference,
    row.attemptId,
  ];
  if (
    JSON.stringify(actual) !== JSON.stringify(expected) ||
    JSON.stringify([...row.accountIds].sort()) !== JSON.stringify([...seed.accountIds].sort()) ||
    JSON.stringify([
      row.author.user_id,
      row.messageStatus,
      row.result.subjectId,
      row.result.subjectVersion,
      row.result.intentId,
      row.result.messageId,
      row.resultId,
      row.initialMessageId,
      row.initialProviderKey,
    ]) !==
      JSON.stringify([
        row.actorId,
        row.status,
        row.subjectId,
        row.subjectVersion,
        row.intentId,
        row.messageId,
        row.messageId,
        row.messageId,
        row.messageId,
      ])
  )
    throw new DatabaseUnavailableError();
}
function workerClaim(row: z.output<typeof outboundReadbackRow>, seed: OutboundWorkerSeed) {
  return Object.freeze({
    ...seed,
    claimId: row.claimId,
    claimRevision: row.claimRevision,
    attemptId: row.attemptId,
    attemptRevision: row.attemptRevision,
    providerKey: row.providerKey,
    claimedAt: row.claimedAt,
    leaseExpiresAt: row.leaseExpiresAt,
    initiationCount: row.initiationCount,
    action: row.status === 'queued' ? 'authorize_send' : 'reconcile',
  });
}
