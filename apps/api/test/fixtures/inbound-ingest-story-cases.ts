import assert from 'node:assert/strict';
import type { InboundHttpFixture } from './inbound-ingest-http.js';
import { storyMediaEvent, eventBase } from './inbound-ingest-event-values.js';
import {
  inboundCase,
  messageOf,
  pageWith,
  counts,
  successful,
  failedWithoutACK,
} from './inbound-ingest-assertions.js';
async function textAndRevoke(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f, undefined, 'whatsapp'),
    m = messageOf(c),
    base = eventBase(c);
  const author = m.payload.identity;
  const create = {
    ...base,
    event_id: 'story-text',
    kind: 'contact_story' as const,
    payload: {
      action: 'create' as const,
      external_story_id: 'story-literal',
      author,
      occurred_at: base.occurred_at,
      published_at: base.occurred_at,
      expires_at: '2091-01-01T00:00:00Z',
      content: { kind: 'text' as const, text: 'controlled story' },
    },
  };
  const revoke = {
    ...base,
    event_id: 'story-revoke',
    kind: 'contact_story' as const,
    payload: {
      action: 'revoke' as const,
      external_story_id: 'story-literal',
      author,
      occurred_at: base.occurred_at,
    },
  };
  f.state.page = pageWith(c, [create, revoke]);
  await successful(f, c);
  assert.deepEqual(await counts(f, c), { inbox: 2, messages: 0, media: 0 });
  const rows = await f.gateway.auth.database.admin.query<{
    envelope: { kind: string; payload: { action: string } };
  }>('SELECT envelope FROM messaging.inbound_inbox WHERE tenant_id=$1 ORDER BY event_id', [
    c.origin.tenantId,
  ]);
  assert.deepEqual(
    rows.rows.map((row) => row.envelope.payload.action),
    ['revoke', 'create'],
  );
  results.push(
    'eighth native kind: exact WhatsApp story text/create/revoke durable inbox facts ACK without inventing a Messaging chat/message; Media metadata/TTL adoption separately qualified',
  );
}
async function storyMedia(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f, undefined, 'whatsapp'),
    m = messageOf(c);
  f.state.page = pageWith(c, [m, storyMediaEvent(c)]);
  await failedWithoutACK(f, c);
  assert.deepEqual(await counts(f, c), { inbox: 0, messages: 0, media: 0 });
  results.push(
    'accepted WhatsApp story-media requires missing genuine Media story target participant: whole actual SQL batch rolls back and no ACK; no synthetic message/job/permission',
  );
}
async function ignoredStoryMedia(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f, undefined, 'whatsapp'),
    old = storyMediaEvent(c);
  if (old.kind !== 'contact_story' || old.payload.action !== 'create')
    throw new Error('Invalid story fixture');
  f.state.page = pageWith(c, [
    {
      ...old,
      event_id: 'ignored-story-media',
      payload: { ...old.payload, occurred_at: '2000-01-01T00:00:00Z' },
    },
  ]);
  await successful(f, c);
  assert.deepEqual(await counts(f, c), { inbox: 1, messages: 0, media: 0 });
  results.push(
    'before-cutoff WhatsApp story-media commits only ignored tombstone/checkpoint and ACK, zero story history/descriptors/jobs',
  );
}
export async function inboundStoryCases(f: InboundHttpFixture, results: string[]): Promise<void> {
  await textAndRevoke(f, results);
  await storyMedia(f, results);
  await ignoredStoryMedia(f, results);
}
