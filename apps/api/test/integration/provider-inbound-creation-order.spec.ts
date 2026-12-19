import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import type { CreationBinding } from '../../src/modules/connections/application/provider-inbound.facade.js';
import type { NativeInboundEnvelope } from '../../src/modules/connections/domain/provider-inbound-envelope.js';
import {
  captureInboundPage,
  fingerprint,
} from '../../src/modules/connections/infrastructure/provider-inbound-validation.js';
import {
  capturedBoundary,
  creationCandidate,
  verifiedCreation,
} from '../../src/modules/connections/infrastructure/provider-inbound-source-validation.js';

const tenantId = randomUUID();
const accountId = randomUUID();
const peerId = '46071';
const origin = {
  tenantId,
  accountId,
  nativeAccountId: randomUUID(),
  provider: 'telegram' as const,
  connectorId: 'fixture',
  companyId: 'fixture',
  profile: 'v3:c5148946340d06c9549ea3a539daab723c88fad5:telegram',
  nativeIdentityFingerprint: '1'.repeat(64),
  accountGeneration: 1,
  configVersion: 1,
  resourceRevision: 1,
  effectiveCutoff: '2030-01-01T00:00:00Z',
};
const binding: CreationBinding = {
  origin,
  sourceId: 'source',
  runtimeEpoch: 'one',
  workspaceRevision: 1,
  route: {
    tenantId,
    accountId,
    subjectId: randomUUID(),
    conversationId: randomUUID(),
    boundaryId: randomUUID(),
    peerId,
    dialogGeneration: 7,
  },
};
const cut = { id: randomUUID(), stream: randomUUID(), pts: 100 };
const event = {
  schema_version: '1',
  account_id: origin.nativeAccountId,
  event_id: randomUUID(),
  occurred_at: origin.effectiveCutoff,
  kind: 'message',
  payload: {
    external_conversation_id: peerId,
    external_message_id: peerId + ':82',
    direction: 'inbound',
    source: 'live',
    conversation_kind: 'direct',
    identity: { messenger: 'telegram', external_peer_id: peerId, username: null, phone: null },
    occurred_at: origin.effectiveCutoff,
    text: 'same timestamp',
    documents: [],
    unsupported_type: null,
    idempotency_key: null,
  },
} as const;
function batch(item: NativeInboundEnvelope) {
  return {
    origin,
    claimId: randomUUID(),
    claimRevision: 1,
    leaseExpiresAt: origin.effectiveCutoff,
    actorId: 'private-service',
    requestedCursor: null,
    fingerprint: 'a'.repeat(64),
    page: captureInboundPage({ items: [item], next_cursor: 'issued', has_more: false }, origin),
  };
}
it('requires the complete native response to match the committed route and the exact batch envelope', () => {
  const view = batch(event);
  const selected = creationCandidate(view, binding, event.event_id);
  const reply = {
    status: 'after',
    binding,
    cut,
    cursor: 'issued',
    event,
    pts: 101,
    ptsCount: 1,
    rawSha256: 'b'.repeat(64),
  };
  expect(verifiedCreation(reply, binding, cut, selected)).toMatchObject({
    status: 'after',
    eventId: event.event_id,
    envelopeFingerprint: fingerprint(selected.event),
    batchFingerprint: view.fingerprint,
  });
  for (const change of [
    { binding: { ...binding, runtimeEpoch: 'other' } },
    { cut: { ...cut, id: randomUUID() } },
    { pts: 100 },
    { pts: 102, ptsCount: 3 },
    { ptsCount: 0 },
    { cursor: 'other' },
    { event: { ...event, payload: { ...event.payload, text: 'replaced' } } },
  ]) {
    expect(verifiedCreation({ ...reply, ...change }, binding, cut, selected)).toEqual({
      status: 'unknown',
    });
  }
});
it('rejects a cut echoed for another purge, native identity or source revision', () => {
  const reply = { status: 'captured', binding, cut };
  expect(capturedBoundary(reply, binding)).toEqual(reply);
  for (const next of [
    { ...binding, route: { ...binding.route, boundaryId: randomUUID() } },
    { ...binding, origin: { ...origin, nativeIdentityFingerprint: '2'.repeat(64) } },
    { ...binding, workspaceRevision: 2 },
  ]) {
    expect(capturedBoundary(reply, next)).toEqual({ status: 'unknown' });
  }
});
it('requires a current incoming direct creation for the exact peer in the batch', () => {
  for (const change of [
    { source: 'history' },
    { direction: 'outbound' },
    { conversation_kind: 'channel' },
    { external_message_id: '123:82' },
    { external_conversation_id: '123' },
  ] as const) {
    expect(() =>
      creationCandidate(
        batch({ ...event, payload: { ...event.payload, ...change } }),
        binding,
        event.event_id,
      ),
    ).toThrow();
  }
  expect(() => creationCandidate(batch(event), binding, 'absent')).toThrow();
});
