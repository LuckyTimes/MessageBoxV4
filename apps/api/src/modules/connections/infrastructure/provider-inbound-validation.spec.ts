import { expect, it } from 'vitest';
import type { InboundOrigin } from '../domain/provider-inbound.js';
import { captureInboundPage } from './provider-inbound-validation.js';
import { nativeEnvelopeSchema } from './provider-inbound-envelope.js';
const origin: InboundOrigin = {
  tenantId: '00000000-0000-4000-8000-000000000001',
  accountId: '00000000-0000-4000-8000-000000000002',
  provider: 'telegram',
  connectorId: 'controlled',
  companyId: 'controlled',
  nativeAccountId: 'native:opaque:001',
  profile: 'controlled',
  nativeIdentityFingerprint: 'a'.repeat(64),
  accountGeneration: 1,
  configVersion: 1,
  resourceRevision: 1,
  effectiveCutoff: '2026-11-16T00:00:00Z',
};
function message() {
  return {
    schema_version: '1',
    event_id: 'opaque:00090071992547409930001',
    account_id: origin.nativeAccountId,
    occurred_at: '2026-11-16T10:00:00Z',
    kind: 'message',
    payload: {
      external_conversation_id: '-90071992547409930002',
      external_message_id: '00090071992547409930003',
      identity: {
        messenger: 'telegram',
        external_peer_id: '00090071992547409930004',
        username: null,
        phone: null,
      },
      direction: 'inbound',
      source: 'history',
      occurred_at: '2026-11-16T10:00:00Z',
      text: null,
      documents: [],
      unsupported_type: 'live_location',
      idempotency_key: null,
    },
  };
}
function page(items: readonly unknown[]): unknown {
  return { items, next_cursor: 'opaque:00090071992547409930005', has_more: false };
}
it('B01 preserves large signed opaque IDs and an explicit unsupported content marker', () => {
  const result = captureInboundPage(page([message()]), origin);
  const event = result.items[0];
  expect(event?.kind).toBe('message');
  if (event?.kind !== 'message') throw new Error('Missing parsed message');
  expect(event.payload.external_conversation_id).toBe('-90071992547409930002');
  expect(event.payload.unsupported_type).toBe('live_location');
  expect(Object.isFrozen(event.payload)).toBe(true);
});
it('B02 rejects unknown version, wrong kind payload and extra envelope properties', () => {
  expect(() => captureInboundPage(page([{ ...message(), schema_version: 1 }]), origin)).toThrow();
  expect(() => captureInboundPage(page([{ ...message(), kind: 'status' }]), origin)).toThrow();
  expect(() =>
    captureInboundPage(page([{ ...message(), native_url: 'https://untrusted.invalid' }]), origin),
  ).toThrow();
});
it('B03 rejects account crossover, messenger crossover and duplicate native event IDs', () => {
  const event = message();
  expect(() => captureInboundPage(page([{ ...event, account_id: 'foreign' }]), origin)).toThrow();
  expect(() =>
    captureInboundPage(
      page([
        {
          ...event,
          payload: { ...event.payload, identity: { ...event.payload.identity, messenger: 'max' } },
        },
      ]),
      origin,
    ),
  ).toThrow();
  expect(() => captureInboundPage(page([event, event]), origin)).toThrow();
});
it('B04 retains native call terminal invariants and never coerces opaque IDs to numbers', () => {
  const base = message();
  const payload = {
    call_id: '00000000-0000-4000-8000-000000000003',
    generation: '00000000-0000-4000-8000-000000000004',
    revision: 1,
    external_conversation_id: '9007199254740993',
    direction: 'outbound',
    state: 'ended',
    created_at: '2026-11-16T10:00:00Z',
    started_at: null,
    active_at: null,
    ended_at: '2026-11-16T10:01:00Z',
    duration_ms: null,
    outcome: 'preparation_only',
    evidence: 'never_started',
  };
  expect(nativeEnvelopeSchema.safeParse({ ...base, kind: 'call', payload }).success).toBe(true);
  expect(
    nativeEnvelopeSchema.safeParse({
      ...base,
      kind: 'call',
      payload: { ...payload, ended_at: null },
    }).success,
  ).toBe(false);
  expect(
    nativeEnvelopeSchema.safeParse({
      ...base,
      kind: 'call',
      payload: { ...payload, duration_ms: 1 },
    }).success,
  ).toBe(false);
});
it('B05 strips raw diagnostic details while preserving the qualified native status shape', () => {
  const event = {
    ...message(),
    kind: 'status',
    payload: {
      external_conversation_id: 'opaque-chat',
      external_message_id: null,
      idempotency_key: null,
      status: 'unknown',
      error: {
        code: 'transport_error',
        message: 'safe diagnostic',
        retryable: true,
        details: { secret: 'discard-me' },
      },
    },
  };
  const result = nativeEnvelopeSchema.parse(event);
  if (result.kind !== 'status') throw new Error('Missing status');
  expect(result.payload.error?.details).toEqual({});
});
