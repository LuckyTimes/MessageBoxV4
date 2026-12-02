import assert from 'node:assert/strict';
import { MessageBoxHistoryAuthor, MessageBoxHistorySender } from '@app/contracts';
import type { InboundHttpFixture } from './inbound-ingest-http.js';
import {
  inboundCase,
  messageOf,
  pageWith,
  counts,
  successful,
  type InboundCase,
} from './inbound-ingest-assertions.js';
async function existingLocalEcho(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f),
    m = messageOf(c);
  f.state.page = pageWith(c, [{ ...m, payload: { ...m.payload, direction: 'outbound' } }]);
  await successful(f, c);
  const original = await seedLocalCanonical(f, c);
  const document = m.payload.documents[0];
  if (!document) throw new Error('Missing actual Media fixture');
  f.state.page = pageWith(
    c,
    [
      {
        ...m,
        event_id: 'first-local-media-echo',
        payload: {
          ...m.payload,
          direction: 'outbound',
          documents: [{ ...document, media_id: 'current-native-echo-locator' }],
        },
      },
    ],
    'opaque:local-echo',
  );
  await successful(f, c);
  assert.deepEqual(await counts(f, c), { inbox: 1, messages: 1, media: 1 });
  const current = await f.gateway.auth.database.admin.query<{ job_id: string }>(
    'SELECT job_id FROM media.attachments WHERE tenant_id=$1',
    [c.origin.tenantId],
  );
  assert.deepEqual(current.rows, original);
  const [row] = (
    await f.gateway.auth.database.admin.query<{ author: unknown; source: string }>(
      'SELECT author,source FROM messaging.messages WHERE tenant_id=$1',
      [c.origin.tenantId],
    )
  ).rows;
  assert(row);
  const author = MessageBoxHistoryAuthor.parse(row.author);
  assert.equal(author.kind, 'user');
  assert.equal(author.user_id, c.scenario.actor.actorId);
  assert.equal(row.source, 'local');
  results.push(
    'pre-existing local canonical fixture: first native media echo adopts real same-message single descriptor/job via public Media readback; original local user author/source preserved, no duplicate job (not040capture retest)',
  );
}
async function seedLocalCanonical(
  f: InboundHttpFixture,
  c: InboundCase,
): Promise<readonly Readonly<{ job_id: string }>[]> {
  const original = await f.gateway.auth.database.admin.query<{ job_id: string }>(
    'SELECT job_id FROM media.attachments WHERE tenant_id=$1',
    [c.origin.tenantId],
  );
  // Pre-existing owner state setup, not a rerun/claim of the040capture producer.
  await f.gateway.auth.database.admin.query(
    'DELETE FROM messaging.inbound_inbox WHERE tenant_id=$1',
    [c.origin.tenantId],
  );
  await f.gateway.auth.database.admin.query(
    "UPDATE messaging.messages SET source='local',author=$1 WHERE tenant_id=$2",
    [
      { kind: 'user', user_id: c.scenario.actor.actorId, display_name: 'Original local sender' },
      c.origin.tenantId,
    ],
  );
  return original.rows;
}
async function groupSender(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f),
    m = messageOf(c);
  const sender = {
    ...m.payload.identity,
    external_peer_id: '-90071992547409939999',
    username: 'Native group sender',
  };
  f.state.page = pageWith(c, [
    {
      ...m,
      payload: {
        ...m.payload,
        conversation_kind: 'group',
        sender,
        conversation_title: 'Native group title',
      },
    },
  ]);
  await successful(f, c);
  const [row] = (
    await f.gateway.auth.database.admin.query<{ author: unknown; sender: unknown }>(
      'SELECT author,sender FROM messaging.messages WHERE tenant_id=$1',
      [c.origin.tenantId],
    )
  ).rows;
  assert(row);
  const author = MessageBoxHistoryAuthor.parse(row.author),
    peer = MessageBoxHistorySender.strip().parse(row.sender);
  assert.equal(author.kind, 'peer');
  assert.equal(author.user_id, null);
  assert.equal(author.display_name, sender.username);
  assert.equal(peer.external_peer_id, sender.external_peer_id);
  results.push(
    'group source peer and actual sender remain separate; stored author/sender pass existing history contracts, nullable user_id never technical principal',
  );
}
export async function inboundExistingCanonicalCases(
  f: InboundHttpFixture,
  results: string[],
): Promise<void> {
  await existingLocalEcho(f, results);
  await groupSender(f, results);
}
