import { expect, it } from 'vitest';
import type { DispatchReadbackRecord } from '../domain/provider-outbound.js';
import {
  captureDispatchReadback,
  captureResultReadback,
  captureBackendOutcome,
  nativeTargetFingerprint,
  requireDispatchCurrent,
} from './provider-outbound-validation.js';

function sample(): DispatchReadbackRecord {
  const record: DispatchReadbackRecord = {
    protocol: 'messaging-dispatch-readback-v1',
    tenantId: id(1),
    actorId: id(2),
    authorityRevision: 'a'.repeat(64),
    authorityNotAfter: null,
    subjectId: id(3),
    conversationId: id(4),
    chatKind: 'direct',
    nativeTarget: {
      externalConversationId: '-9007199254740993',
      externalPeerId: '0009007199254740995@lid',
      chatKind: 'direct',
    },
    nativeTargetFingerprint: '0'.repeat(64),
    responsibilitySessionId: id(5),
    subjectVersion: 1,
    assignmentVersion: 2,
    dialogGeneration: 3,
    accountId: id(6),
    provider: 'telegram',
    nativeIdentityFingerprint: 'b'.repeat(64),
    accountGeneration: 4,
    configVersion: 5,
    resourceRevision: 6,
    outboxId: id(7),
    messageId: id(8),
    attemptId: id(9),
    attemptRevision: 7,
    providerKey: id(10),
    payloadFingerprint: 'c'.repeat(64),
    claimId: id(11),
    claimRevision: 8,
    leaseExpiresAt: '2099-01-01T00:00:00.000Z',
    attemptState: 'sending',
    dispatchAdmissionId: id(12),
    payload: { operation: 'message.text', text: 'literal\r\ntext' },
  };
  return { ...record, nativeTargetFingerprint: nativeTargetFingerprint(record) };
}
function id(value: number): string {
  return '00000000-0000-4000-8000-' + value.toString(16).padStart(12, '0');
}

it('V01 rejects unknown fields, invalid UUIDs, revisions and digests', () => {
  const record = sample();
  expect(() => captureDispatchReadback({ ...record, extra: true })).toThrow();
  expect(() => captureDispatchReadback({ ...record, actorId: 'browser-actor' })).toThrow();
  expect(() =>
    captureDispatchReadback({ ...record, claimRevision: Number.MAX_SAFE_INTEGER + 1 }),
  ).toThrow();
  expect(() => captureDispatchReadback({ ...record, payloadFingerprint: 'not-a-hash' })).toThrow();
});
it('V02 preserves opaque target strings and rejects kind or target digest mismatch', () => {
  const record = sample();
  const captured = captureDispatchReadback(record);
  expect(captured.nativeTarget.externalConversationId).toBe('-9007199254740993');
  expect(captured.nativeTarget.externalPeerId).toBe('0009007199254740995@lid');
  expect(() => captureDispatchReadback({ ...record, chatKind: 'group' })).toThrow();
  expect(() =>
    captureDispatchReadback({
      ...record,
      nativeTarget: { ...record.nativeTarget, externalPeerId: 'another-peer' },
    }),
  ).toThrow();
  expect(() =>
    captureDispatchReadback({
      ...record,
      nativeTarget: {
        ...record.nativeTarget,
        externalConversationId: 9007199254740992,
      },
    }),
  ).toThrow();
});
it('V03 snapshots and freezes nested target and payload rather than retaining mutable input', () => {
  const raw = {
    ...sample(),
    nativeTarget: { ...sample().nativeTarget },
    payload: { operation: 'message.text', text: 'original' },
  };
  const captured = captureDispatchReadback(raw);
  raw.nativeTarget.externalPeerId = 'mutated';
  raw.payload.text = 'mutated';
  expect(captured.nativeTarget.externalPeerId).toBe('0009007199254740995@lid');
  expect(captured.payload.text).toBe('original');
  expect(Object.isFrozen(captured.nativeTarget)).toBe(true);
  expect(Object.isFrozen(captured.payload)).toBe(true);
});
it('V04 retains literal Unicode scalar text and rejects empty, NUL and unpaired-surrogate text', () => {
  const record = sample();
  expect(captureDispatchReadback(record).payload.text).toBe('literal\r\ntext');
  expect(() =>
    captureDispatchReadback({ ...record, payload: { operation: 'message.text', text: ' \t\r\n' } }),
  ).toThrow();
  expect(() =>
    captureDispatchReadback({ ...record, payload: { operation: 'message.text', text: '\0' } }),
  ).toThrow();
  expect(() =>
    captureDispatchReadback({ ...record, payload: { operation: 'message.text', text: '\ud800' } }),
  ).toThrow();
  expect(() =>
    captureDispatchReadback({
      ...record,
      payload: { operation: 'message.text', text: '😀'.repeat(4096) },
    }),
  ).not.toThrow();
  expect(() =>
    captureDispatchReadback({
      ...record,
      payload: { operation: 'message.text', text: '😀'.repeat(4097) },
    }),
  ).toThrow();
});
it('V05 validates voice MIME, duration, bytes and WhatsApp ceiling without granting byte authority', () => {
  const record = sample();
  const payload = {
    operation: 'message.voice',
    text: null,
    attachmentId: id(20),
    messageAttachmentId: id(21),
    sha256: 'd'.repeat(64),
    bytes: 20 * 1024 * 1024,
    durationSeconds: 600,
    mimeType: 'audio/ogg',
  };
  expect(() => captureDispatchReadback({ ...record, payload })).not.toThrow();
  expect(() =>
    captureDispatchReadback({ ...record, payload: { ...payload, bytes: payload.bytes + 1 } }),
  ).toThrow();
  expect(() =>
    captureDispatchReadback({ ...record, payload: { ...payload, durationSeconds: 600.1 } }),
  ).toThrow();
  expect(() =>
    captureDispatchReadback({ ...record, payload: { ...payload, mimeType: 'video/mp4' } }),
  ).toThrow();
  const whatsapp = { ...record, provider: 'whatsapp' as const };
  const bound = { ...whatsapp, nativeTargetFingerprint: nativeTargetFingerprint(whatsapp) };
  expect(() => captureDispatchReadback({ ...bound, payload })).toThrow();
});
it('V06 separates structural readback from real lease and authority expiry checks', () => {
  const record = sample();
  expect(() => {
    requireDispatchCurrent(record);
  }).not.toThrow();
  const expired = { ...record, leaseExpiresAt: '2000-01-01T00:00:00.000Z' };
  expect(() => captureDispatchReadback(expired)).not.toThrow();
  expect(() => {
    requireDispatchCurrent(expired);
  }).toThrow();
  expect(() => {
    requireDispatchCurrent({ ...record, authorityNotAfter: '2000-01-01T00:00:00.000Z' });
  }).toThrow();
  expect(() => captureDispatchReadback({ ...record, leaseExpiresAt: 'tomorrow' })).toThrow();
});
it('V07 rejects stale final attempt and claim readback revisions', () => {
  const origin = sample();
  expect(() =>
    captureResultReadback({
      origin,
      currentAttemptRevision: origin.attemptRevision + 1,
      currentClaimRevision: origin.claimRevision,
    }),
  ).toThrow();
  expect(() =>
    captureResultReadback({
      origin,
      currentAttemptRevision: origin.attemptRevision,
      currentClaimRevision: origin.claimRevision + 1,
    }),
  ).toThrow();
});
it('V08 accepts only the original key and never invents delivery or a qualified native negative', () => {
  const origin = sample();
  expect(
    captureBackendOutcome(origin, 'epoch', {
      kind: 'accepted',
      providerKey: origin.providerKey,
      externalId: 'opaque-message',
    }),
  ).toEqual({ kind: 'accepted', providerKey: origin.providerKey, externalId: 'opaque-message' });
  expect(
    captureBackendOutcome(origin, 'epoch', {
      kind: 'accepted',
      providerKey: id(99),
      externalId: 'foreign-message',
    }),
  ).toMatchObject({ kind: 'unknown', reason: 'invalid_response' });
  expect(
    captureBackendOutcome(origin, 'epoch', {
      kind: 'proven_not_accepted',
      providerKey: origin.providerKey,
      reason: 'transient',
      evidence: {
        phase: 'before_native_message_initiation',
        dispatchAdmissionId: origin.dispatchAdmissionId,
        providerKey: origin.providerKey,
        payloadFingerprint: origin.payloadFingerprint,
        nativeIdentityFingerprint: origin.nativeIdentityFingerprint,
        accountGeneration: origin.accountGeneration,
        runtimeEpoch: 'epoch',
        sourceBranch: 'unreviewed-native-branch',
      },
    }),
  ).toMatchObject({ kind: 'unknown', reason: 'unqualified_negative' });
});

it('V09 a throwing native result getter remains unknown after invocation', () => {
  const origin = sample();
  const raw = {
    get kind(): string {
      throw new Error('Invalid native getter');
    },
  };
  expect(captureBackendOutcome(origin, 'controlled-runtime', raw)).toEqual({
    kind: 'unknown',
    providerKey: origin.providerKey,
    reason: 'invalid_response',
  });
});
