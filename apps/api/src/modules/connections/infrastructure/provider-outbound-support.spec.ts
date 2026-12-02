import { expect, it } from 'vitest';
import type { DispatchReadbackRecord } from '../domain/provider-outbound.js';
import type { CapabilityFact, ProviderObservationResult } from '../domain/provider-contract.js';
import { checkOutboundSupport } from './provider-outbound-support.js';
import { nativeTargetFingerprint } from './provider-outbound-validation.js';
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

function observed(): Extract<ProviderObservationResult, { status: 'observed' }> {
  const fact: CapabilityFact = {
    operation: 'message.text',
    direction: 'outgoing',
    chatKind: 'direct',
    support: true,
    advertisedSupport: true,
    preservationSupport: true,
    provenance: 'advertised',
    presence: 'explicit',
    readiness: 'unknown',
    reason: 'not_observed',
    obligationIds: [],
  };
  return {
    status: 'observed',
    facts: [fact],
    sendLimits: {
      maxTextCharacters: 4096,
      allowedMimeTypes: ['audio/ogg'],
      provenance: 'advertised',
    },
  };
}
it('S01 requires normalized true for exact direction and kind, not advertised support', () => {
  const record = sample();
  const result = observed();
  expect(() => {
    checkOutboundSupport(record, result);
  }).not.toThrow();
  const fact = result.facts[0];
  if (!fact) throw new Error('Missing unit fact');
  expect(() => {
    checkOutboundSupport(record, {
      ...result,
      facts: [{ ...fact, support: null, advertisedSupport: true }],
    });
  }).toThrow();
  expect(() => {
    checkOutboundSupport(record, {
      ...result,
      facts: [{ ...fact, support: false }],
    });
  }).toThrow();
  expect(() => {
    checkOutboundSupport(record, {
      ...result,
      facts: [{ ...fact, direction: 'incoming' }],
    });
  }).toThrow();
});
it('S02 rejects missing or lower observed numeric limits even if support is true', () => {
  const record = sample();
  expect(() => {
    checkOutboundSupport(record, { ...observed(), sendLimits: undefined });
  }).toThrow();
  expect(() => {
    checkOutboundSupport(record, {
      ...observed(),
      sendLimits: { maxTextCharacters: 1, allowedMimeTypes: null, provenance: 'advertised' },
    });
  }).toThrow();
  expect(() => {
    checkOutboundSupport(record, { status: 'unavailable' });
  }).toThrow();
});
it('S03 keeps unknown byte limits unavailable and applies exact byte/MIME observations', () => {
  const base = { ...sample(), provider: 'whatsapp' as const };
  const record = {
    ...base,
    nativeTargetFingerprint: nativeTargetFingerprint(base),
    payload: {
      operation: 'message.voice' as const,
      text: null,
      attachmentId: id(20),
      messageAttachmentId: id(21),
      sha256: 'd'.repeat(64),
      bytes: 16 * 1024 * 1024,
      durationSeconds: 1,
      mimeType: 'audio/ogg',
    },
  };
  const result = observed();
  const fact = result.facts[0];
  if (!fact) throw new Error('Missing unit fact');
  const voice = { ...result, facts: [{ ...fact, operation: 'message.voice' }] };
  expect(() => {
    checkOutboundSupport(record, voice);
  }).toThrow();
  const known = {
    ...voice,
    mediaLimits: [
      {
        operation: 'message.voice' as const,
        direction: 'outgoing' as const,
        bytes: 16 * 1024 * 1024,
        provenance: 'source_preservation' as const,
        source: 'D05-r3:WA-voice16MiB:c514894' as const,
      },
    ],
  };
  expect(() => {
    checkOutboundSupport(record, known);
  }).not.toThrow();
  expect(() => {
    checkOutboundSupport(
      { ...record, payload: { ...record.payload, bytes: 16 * 1024 * 1024 + 1 } },
      known,
    );
  }).toThrow();
  expect(() => {
    checkOutboundSupport(
      { ...record, payload: { ...record.payload, mimeType: 'video/mp4' } },
      known,
    );
  }).toThrow();
});
