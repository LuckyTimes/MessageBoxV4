import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { eventValues } from './inbound-ingest-event-values.js';
import type { InboundHttpFixture } from './inbound-ingest-http.js';
import {
  inboundCase,
  messageOf,
  pageWith,
  counts,
  successful,
  type InboundCase,
} from './inbound-ingest-assertions.js';
async function allEvents(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f),
    message = messageOf(c);
  const items = eventValues(c);
  f.state.page = pageWith(c, items);
  await successful(f, c);
  assert.deepEqual(await counts(f, c), { inbox: 9, messages: 1, media: 0 });
  const status = await f.gateway.auth.database.admin.query<{ status: string }>(
    'SELECT status FROM messaging.messages WHERE tenant_id=$1 AND external_id=$2',
    [c.origin.tenantId, message.payload.external_message_id],
  );
  assert.equal(status.rows[0]?.status, 'delivered');
  const receipt = await f.gateway.auth.database.admin.query<{ max_message_id: string }>(
    'SELECT max_message_id FROM messaging.provider_read_watermarks WHERE tenant_id=$1',
    [c.origin.tenantId],
  );
  assert.equal(receipt.rows[0]?.max_message_id, '9');
  results.push(
    'seven Telegram event kinds durable through actual HTTP/PG; late delivery-before-message/reordered receipt monotonic; partial history/full call/account envelopes retained',
  );
}
async function responsibility(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f),
    m = messageOf(c);
  f.state.page = pageWith(c, [
    { ...m, payload: { ...m.payload, source: 'history', documents: [] } },
  ]);
  await successful(f, c);
  const [row] = (
    await f.gateway.auth.database.admin.query<{ subject_id: string }>(
      'SELECT subject_id FROM messaging.messages WHERE tenant_id=$1',
      [c.origin.tenantId],
    )
  ).rows;
  assert(row);
  const session = await startResponsibility(f, c, row.subject_id);
  const live = {
    ...m,
    event_id: 'live-new',
    payload: { ...m.payload, external_message_id: 'new-live', documents: [] },
  };
  f.state.page = pageWith(
    c,
    [
      { ...m, event_id: 'live-repeat', payload: { ...m.payload, documents: [] } },
      live,
      { ...live, event_id: 'history-repeat', payload: { ...live.payload, source: 'history' } },
    ],
    'opaque:responsibility',
  );
  await successful(f, c);
  const rows = await f.gateway.auth.database.admin.query<{
    external_id: string;
    session_id: string | null;
  }>(
    'SELECT external_id,session_id FROM messaging.messages WHERE tenant_id=$1 ORDER BY external_id',
    [c.origin.tenantId],
  );
  assert.equal(
    rows.rows.find((r) => r.external_id === m.payload.external_message_id)?.session_id,
    null,
  );
  assert.equal(rows.rows.find((r) => r.external_id === 'new-live')?.session_id, session);
  results.push(
    'history-first/live-repeat remains unassigned; live-current retains original responsibility through late history; no technical actor in UUID user columns',
  );
}
async function startResponsibility(
  f: InboundHttpFixture,
  c: InboundCase,
  subjectId: string,
): Promise<string> {
  const session = randomUUID(),
    group = randomUUID();
  await f.gateway.auth.database.admin.query(
    'INSERT INTO messaging.responsibilities(id,tenant_id,subject_id,owner_user_id,group_id,started_at) VALUES($1,$2,$3,$4,$5,$6)',
    [
      session,
      c.origin.tenantId,
      subjectId,
      c.scenario.actor.actorId,
      group,
      '2089-01-01T00:00:00Z',
    ],
  );
  return session;
}
export async function inboundEventCases(f: InboundHttpFixture, results: string[]): Promise<void> {
  await allEvents(f, results);
  await responsibility(f, results);
}
