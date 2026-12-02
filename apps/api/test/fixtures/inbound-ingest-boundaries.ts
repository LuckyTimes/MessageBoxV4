import assert from 'node:assert/strict';
import type { InboundHttpFixture } from './inbound-ingest-http.js';
import {
  inboundCase,
  messageOf,
  pageWith,
  counts,
  successful,
  failedWithoutACK,
} from './inbound-ingest-assertions.js';
async function cutoff(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f, '2026-11-17T00:00:00.123456Z'),
    m = messageOf(c);
  const old = {
    ...m,
    event_id: 'old',
    payload: {
      ...m.payload,
      external_message_id: 'old',
      occurred_at: '2026-11-17T00:00:00.123455Z',
    },
  };
  const equal = {
    ...m,
    event_id: 'equal',
    payload: {
      ...m.payload,
      external_message_id: 'equal',
      occurred_at: '2026-11-17T00:00:00.123456Z',
    },
  };
  const after = {
    ...m,
    event_id: 'after',
    payload: {
      ...m.payload,
      external_message_id: 'after',
      occurred_at: '2026-11-17T00:00:00.123457Z',
    },
  };
  f.state.page = pageWith(c, [old, equal, after]);
  await successful(f, c);
  assert.deepEqual(await counts(f, c), { inbox: 3, messages: 2, media: 2 });
  const rows = await f.gateway.auth.database.admin.query<{
    disposition: { disposition: string; media: unknown[] };
  }>('SELECT disposition FROM messaging.inbound_inbox WHERE tenant_id=$1 AND event_id=$2', [
    c.origin.tenantId,
    'old',
  ]);
  const stored = rows.rows[0];
  assert(stored);
  assert.equal(stored.disposition.disposition, 'ignored_before_cutoff');
  assert.deepEqual(stored.disposition.media, []);
  results.push(
    'mixed batch microsecond cutoff before/equal/after: ignored inbox+checkpoint zero old Media; equal/after real descriptors preserve fractions',
  );
}
async function invalid(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f),
    m = messageOf(c);
  f.state.page = { ...c.page, items: [m, { ...m, schema_version: '2', event_id: 'unknown' }] };
  await failedWithoutACK(f, c);
  assert.deepEqual(await counts(f, c), { inbox: 0, messages: 0, media: 0 });
  results.push(
    'unknown schema after valid item aborts whole batch without ACK or partial content/checkpoint',
  );
  const d = await inboundCase(f);
  f.state.page = pageWith(d, [{ ...messageOf(d), account_id: c.origin.nativeAccountId }]);
  await failedWithoutACK(f, d);
  assert.deepEqual(await counts(f, d), { inbox: 0, messages: 0, media: 0 });
  results.push('foreign native account batch denied with zero owning content');
  const e = await inboundCase(f);
  const before = f.state.polls;
  const result = await f.http(e.token, { tenantId: c.origin.tenantId });
  assert.equal(result.status, 422);
  assert.equal(f.state.polls, before);
  results.push('strict HTTP DTO rejects caller-selected tenant/account/target before native poll');
}
async function dedup(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f),
    m = messageOf(c);
  f.state.page = pageWith(c, [
    m,
    { ...m, event_id: 'history-event', payload: { ...m.payload, source: 'history' } },
  ]);
  await successful(f, c);
  assert.deepEqual(await counts(f, c), { inbox: 2, messages: 1, media: 1 });
  f.state.page = pageWith(
    c,
    [
      {
        ...m,
        event_id: 'echo',
        payload: {
          ...m.payload,
          external_conversation_id: 'echo-peer',
          external_message_id: 'echo-message',
          direction: 'outbound',
          documents: [],
        },
      },
    ],
    'opaque:lexically:00000',
  );
  await successful(f, c);
  const contact = await f.gateway.auth.database.admin.query<{ n: number }>(
    'SELECT count(*)::int n FROM messaging.contacts WHERE tenant_id=$1',
    [c.origin.tenantId],
  );
  assert.equal(contact.rows[0]?.n, 1);
  results.push(
    'live/history canonical dedup preserves one object/job; external outbound echo creates no self-contact; nonnumeric cursor advances exactly',
  );
  const collision = { ...m, payload: { ...m.payload, text: 'changed native event' } };
  f.state.page = pageWith(c, [collision], 'opaque:collision');
  await failedWithoutACK(f, c);
  assert.deepEqual(await counts(f, c), { inbox: 3, messages: 2, media: 1 });
  results.push(
    'same native event ID with changed envelope hash rejected without second effect or ACK',
  );
}
export async function inboundBoundaryCases(
  f: InboundHttpFixture,
  results: string[],
): Promise<void> {
  await cutoff(f, results);
  await invalid(f, results);
  await dedup(f, results);
}
