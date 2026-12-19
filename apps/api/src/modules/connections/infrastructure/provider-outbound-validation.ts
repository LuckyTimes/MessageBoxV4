import { createHash } from 'node:crypto';
import { z } from 'zod';
import { MessageBoxUuid } from '@app/contracts';
import {
  ProviderOutboundUnavailableError,
  type BackendSendResult,
  type CheckedDispatchOutcome,
  type DispatchPayload,
  type DispatchReadbackRecord,
  type DispatchResultReadback,
} from '../domain/provider-outbound.js';
import type { Provider } from '../domain/provider-contract.js';

const uuid = MessageBoxUuid.transform((value) => value.toLowerCase());
const revision = z.int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const digest = z.string().regex(/^[a-f0-9]{64}$/u);
const text = z.string().refine((value) => value.isWellFormed() && !value.includes('\0'));
const opaque = text.refine((value) => value.length > 0);
const timestamp = z.iso.datetime().refine((value) => Number.isFinite(Date.parse(value)));
const chatKind = z.enum(['direct', 'group', 'channel']);
const provider = z.enum(['telegram', 'whatsapp', 'max']);
const mimeType = z.string().regex(/^[a-zA-Z0-9!#$&^_.+-]+\/[a-zA-Z0-9!#$&^_.+-]+$/u);
const attachment = {
  text: text.nullable(),
  attachmentId: uuid,
  messageAttachmentId: uuid,
  sha256: digest,
  bytes: z.int().positive().max(Number.MAX_SAFE_INTEGER),
  durationSeconds: z.number().nullable(),
  mimeType,
};
const payload = z.discriminatedUnion('operation', [
  z.strictObject({ operation: z.literal('message.text'), text }),
  z.strictObject({ operation: z.literal('message.document'), ...attachment }),
  z.strictObject({ operation: z.literal('message.voice'), ...attachment }),
]);
const target = z.strictObject({
  externalConversationId: opaque,
  externalPeerId: opaque,
  chatKind,
});
const readback = z.strictObject({
  protocol: z.literal('messaging-dispatch-readback-v1'),
  tenantId: uuid,
  actorId: uuid,
  authorityRevision: digest,
  authorityNotAfter: timestamp.nullable(),
  subjectId: uuid,
  conversationId: uuid,
  chatKind,
  nativeTarget: target,
  nativeTargetFingerprint: digest,
  responsibilitySessionId: uuid,
  subjectVersion: revision,
  assignmentVersion: revision,
  dialogGeneration: revision,
  accountId: uuid,
  provider,
  nativeIdentityFingerprint: digest,
  accountGeneration: revision,
  configVersion: revision,
  resourceRevision: revision.min(1),
  outboxId: uuid,
  messageId: uuid,
  attemptId: uuid,
  attemptRevision: revision,
  providerKey: uuid,
  payloadFingerprint: digest,
  claimId: uuid,
  claimRevision: revision,
  leaseExpiresAt: timestamp,
  attemptState: z.literal('sending'),
  dispatchAdmissionId: uuid,
  payload,
});
const resultReadback = z.strictObject({
  origin: readback,
  currentAttemptRevision: revision,
  currentClaimRevision: revision,
});
const noInitiation = z.strictObject({
  phase: z.literal('before_native_message_initiation'),
  dispatchAdmissionId: uuid,
  providerKey: uuid,
  payloadFingerprint: digest,
  nativeIdentityFingerprint: digest,
  accountGeneration: revision,
  runtimeEpoch: opaque,
  sourceBranch: opaque,
  attemptId: uuid.optional(),
  nativeTargetFingerprint: digest.optional(),
});
const backendResult = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('accepted'), providerKey: uuid, externalId: opaque }),
  z.strictObject({ kind: z.literal('unknown'), providerKey: uuid }),
  z.strictObject({
    kind: z.literal('proven_not_accepted'),
    providerKey: uuid,
    reason: z.enum(['transient', 'permanent', 'busy', 'unsupported', 'cancelled']),
    evidence: noInitiation,
  }),
]);

export function nativeTargetFingerprint(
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
        record.nativeTarget.externalConversationId,
        record.nativeTarget.externalPeerId,
        record.nativeTarget.chatKind,
      ]),
      'utf8',
    )
    .digest('hex');
}

type AttachmentPayload = Exclude<
  DispatchPayload,
  Readonly<{ operation: 'message.text'; text: string }>
>;
function validateVoice(value: AttachmentPayload): void {
  if (
    value.mimeType !== 'audio/ogg' ||
    value.durationSeconds === null ||
    value.durationSeconds <= 0 ||
    value.durationSeconds > 600
  )
    throw new ProviderOutboundUnavailableError();
}
function validateAttachment(owner: Provider, value: AttachmentPayload): void {
  const voice = value.operation === 'message.voice';
  const bytes = voice ? (owner === 'whatsapp' ? 16 : 20) * 1024 * 1024 : 50 * 1024 * 1024;
  if (value.bytes > bytes) throw new ProviderOutboundUnavailableError();
  if (voice) validateVoice(value);
  else if (value.durationSeconds !== null) throw new ProviderOutboundUnavailableError();
}
function validatePayload(owner: Provider, value: DispatchPayload): void {
  const maximum = owner === 'whatsapp' ? 65536 : 4096;
  if (value.text !== null && Array.from(value.text).length > maximum)
    throw new ProviderOutboundUnavailableError();
  if (value.operation === 'message.text') {
    const hasText = Array.from(value.text).some(
      (character) => ![0, 9, 10, 11, 13, 32].includes(character.codePointAt(0) ?? -1),
    );
    if (!hasText) throw new ProviderOutboundUnavailableError();
  } else validateAttachment(owner, value);
}

/** Structural validation is not verification of Messaging rows or native recipient semantics. */
export function captureDispatchReadback(value: unknown): DispatchReadbackRecord {
  const parsed = readback.safeParse(value);
  if (!parsed.success) throw new ProviderOutboundUnavailableError();
  const record = parsed.data;
  validatePayload(record.provider, record.payload);
  if (
    record.chatKind !== record.nativeTarget.chatKind ||
    nativeTargetFingerprint(record) !== record.nativeTargetFingerprint
  )
    throw new ProviderOutboundUnavailableError();
  return Object.freeze({
    ...record,
    nativeTarget: Object.freeze({ ...record.nativeTarget }),
    payload: Object.freeze({ ...record.payload }),
  });
}

export function captureResultReadback(value: unknown): DispatchResultReadback {
  const parsed = resultReadback.safeParse(value);
  if (!parsed.success) throw new ProviderOutboundUnavailableError();
  const origin = captureDispatchReadback(parsed.data.origin);
  if (
    parsed.data.currentAttemptRevision !== origin.attemptRevision ||
    parsed.data.currentClaimRevision !== origin.claimRevision
  )
    throw new ProviderOutboundUnavailableError();
  return Object.freeze({ ...parsed.data, origin });
}

export function requireDispatchCurrent(record: DispatchReadbackRecord): void {
  if (
    Date.parse(record.leaseExpiresAt) <= Date.now() ||
    (record.authorityNotAfter !== null && Date.parse(record.authorityNotAfter) <= Date.now())
  )
    throw new ProviderOutboundUnavailableError();
}

export function captureProvider(value: unknown): Provider {
  const parsed = provider.safeParse(value);
  if (!parsed.success) throw new ProviderOutboundUnavailableError();
  return parsed.data;
}

function sameEvidence(
  result: Extract<BackendSendResult, { kind: 'proven_not_accepted' }>,
  origin: DispatchReadbackRecord,
  runtimeEpoch: string,
): boolean {
  const evidence = result.evidence;
  return (
    evidence.dispatchAdmissionId === origin.dispatchAdmissionId &&
    evidence.providerKey === origin.providerKey &&
    evidence.payloadFingerprint === origin.payloadFingerprint &&
    evidence.nativeIdentityFingerprint === origin.nativeIdentityFingerprint &&
    evidence.accountGeneration === origin.accountGeneration &&
    evidence.runtimeEpoch === runtimeEpoch
  );
}

export function captureBackendOutcome(
  origin: DispatchReadbackRecord,
  runtimeEpoch: string,
  value: unknown,
): CheckedDispatchOutcome['result'] {
  const unknown = (reason: 'invalid_response' | 'unqualified_negative') =>
    Object.freeze({ kind: 'unknown' as const, providerKey: origin.providerKey, reason });
  const result = parseBackendResult(value);
  if (!opaque.safeParse(runtimeEpoch).success || result?.providerKey !== origin.providerKey)
    return unknown('invalid_response');
  if (result.kind === 'accepted') return Object.freeze(result);
  if (result.kind === 'unknown') return Object.freeze({ ...result, reason: 'provider_exception' });
  if (!sameEvidence(result, origin, runtimeEpoch)) return unknown('invalid_response');
  if (!qualifiedMaxNegative(origin, result)) return unknown('unqualified_negative');
  const { evidence } = result;
  return Object.freeze({ ...result, evidence: Object.freeze(evidence) });
}

function qualifiedMaxNegative(
  origin: DispatchReadbackRecord,
  result: Extract<BackendSendResult, { kind: 'proven_not_accepted' }>,
): boolean {
  const { evidence } = result;
  return (
    origin.provider === 'max' &&
    result.reason === 'transient' &&
    evidence.attemptId === origin.attemptId &&
    evidence.nativeTargetFingerprint === origin.nativeTargetFingerprint &&
    ['max.outbound.v1.network_unavailable', 'max.outbound.v1.media_upload_unavailable'].includes(
      evidence.sourceBranch,
    )
  );
}

function parseBackendResult(value: unknown): z.output<typeof backendResult> | null {
  try {
    return backendResult.parse(value);
  } catch {
    return null;
  }
}
