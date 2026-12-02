import { randomUUID } from 'node:crypto';
import type { NativeInboundEnvelope } from '#modules/connections';
import { messageOf, type InboundCase } from './inbound-ingest-assertions.js';
export function eventBase(
  c: InboundCase,
): Readonly<Pick<NativeInboundEnvelope, 'schema_version' | 'account_id' | 'occurred_at'>> {
  return {
    schema_version: '1' as const,
    account_id: c.origin.nativeAccountId,
    occurred_at: '2090-01-01T00:00:00Z',
  };
}
function delivery(c: InboundCase): NativeInboundEnvelope[] {
  const base = eventBase(c),
    first = messageOf(c);
  const message = {
    ...first,
    payload: {
      ...first.payload,
      external_conversation_id: '123',
      direction: 'outbound' as const,
      documents: [],
    },
  };
  const payload = {
    external_conversation_id: '123',
    external_message_id: message.payload.external_message_id,
    idempotency_key: null,
    error: null,
  };
  return [
    {
      ...base,
      event_id: 'status-delivered',
      kind: 'status',
      payload: { ...payload, status: 'delivered' },
    },
    message,
    {
      ...base,
      event_id: 'status-accepted',
      kind: 'status',
      payload: { ...payload, status: 'accepted' },
    },
  ];
}
function lifecycle(c: InboundCase): NativeInboundEnvelope[] {
  const base = eventBase(c);
  return [
    {
      ...base,
      event_id: 'account',
      kind: 'account',
      payload: {
        state: 'connected',
        qr_data: null,
        expires_at: null,
        required_fields: [],
        error: null,
      },
    },
    {
      ...base,
      event_id: 'history',
      kind: 'history',
      payload: { state: 'partial', limitation: 'bounded controlled fixture', error: null },
    },
    {
      ...base,
      event_id: 'conversation',
      kind: 'conversation',
      payload: { external_conversation_id: '123', title: 'controlled group title', kind: 'direct' },
    },
  ];
}
export function storyMediaEvent(c: InboundCase): NativeInboundEnvelope {
  const base = eventBase(c);
  return {
    ...base,
    event_id: 'story',
    kind: 'contact_story',
    payload: {
      action: 'create',
      external_story_id: 'story:-9007199254740993',
      author: messageOf(c).payload.identity,
      occurred_at: base.occurred_at,
      published_at: base.occurred_at,
      expires_at: '2091-01-01T00:00:00Z',
      content: {
        kind: 'image',
        media: {
          media_id: 'story-opaque',
          name: 'story',
          size: 1,
          mime_type: 'image/png',
          kind: 'image',
        },
      },
    },
  };
}
function read(c: InboundCase): NativeInboundEnvelope[] {
  const base = eventBase(c),
    payload = {
      external_conversation_id: '123',
      receipt: 'read' as const,
      scope: 'outgoing' as const,
    };
  return [
    {
      ...base,
      event_id: 'receipt-9',
      kind: 'read_receipt',
      payload: { ...payload, max_message_id: 9 },
    },
    {
      ...base,
      event_id: 'receipt-3',
      kind: 'read_receipt',
      payload: { ...payload, max_message_id: 3 },
    },
  ];
}
function call(c: InboundCase): NativeInboundEnvelope {
  const base = eventBase(c);
  return {
    ...base,
    event_id: 'call',
    kind: 'call',
    payload: {
      call_id: randomUUID(),
      generation: randomUUID(),
      revision: 1,
      external_conversation_id: '123',
      direction: 'inbound',
      state: 'prepared',
      created_at: base.occurred_at,
      started_at: null,
      active_at: null,
      ended_at: null,
      duration_ms: null,
      outcome: null,
      evidence: 'none',
    },
  };
}
export function eventValues(c: InboundCase): NativeInboundEnvelope[] {
  return [...delivery(c), ...lifecycle(c), ...read(c), call(c)];
}
