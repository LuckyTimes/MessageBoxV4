import assert from 'node:assert/strict';
import type { InboundHttpFixture } from './inbound-ingest-http.js';
import {
  inboundCase,
  messageOf,
  pageWith,
  counts,
  successful,
  failedWithoutACK,
  type InboundCase,
} from './inbound-ingest-assertions.js';
async function maxPromotion(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f, undefined, 'max'),
    m = messageOf(c);
  const message = {
    ...m,
    payload: {
      ...m.payload,
      conversation_kind: 'unknown' as const,
      identity: { ...m.payload.identity, external_peer_id: m.payload.external_conversation_id },
    },
  };
  f.state.page = pageWith(c, [message]);
  await successful(f, c);
  const before = await bindings(f, c);
  const known = {
    ...message,
    event_id: 'max-authoritative-promotion',
    payload: {
      ...message.payload,
      conversation_kind: 'group' as const,
      conversation_title: 'MAX controlled group',
      sender: {
        ...message.payload.identity,
        external_peer_id: 'signed-sender:-90071992547409930000',
      },
    },
  };
  f.state.page = pageWith(c, [known], 'opaque:max:known');
  await successful(f, c);
  const after = await bindings(f, c);
  assert.deepEqual(after, before);
  assert.deepEqual(await counts(f, c), { inbox: 2, messages: 1, media: 1 });
  results.push(
    'actual MAX admitted pipeline: authoritative unknown-to-group promotion preserves message/subject/session and one descriptor; signed IDs never infer kind',
  );
  f.state.page = pageWith(
    c,
    [
      {
        ...known,
        event_id: 'max-conflicting-kind',
        payload: { ...known.payload, conversation_kind: 'direct' },
      },
    ],
    'opaque:max:conflict',
  );
  await failedWithoutACK(f, c);
  results.push('contradictory known MAX kind rejected atomically, no identity guessing or ACK');
}
async function bindings(
  f: InboundHttpFixture,
  c: InboundCase,
): Promise<readonly Readonly<{ id: string; subject_id: string; session_id: string | null }>[]> {
  const rows = await f.gateway.auth.database.admin.query<{
    id: string;
    subject_id: string;
    session_id: string | null;
  }>('SELECT id,subject_id,session_id FROM messaging.messages WHERE tenant_id=$1', [
    c.origin.tenantId,
  ]);
  return rows.rows;
}
async function whatsapp(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f, undefined, 'whatsapp');
  await successful(f, c);
  assert.deepEqual(await counts(f, c), { inbox: 1, messages: 1, media: 1 });
  results.push(
    'actual WhatsApp admitted source/account pipeline commits inbox/canonical Media and ACK through real020027044 composition',
  );
}
export async function inboundProviderCases(
  f: InboundHttpFixture,
  results: string[],
): Promise<void> {
  await maxPromotion(f, results);
  await whatsapp(f, results);
}
