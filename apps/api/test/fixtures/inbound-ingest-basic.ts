import { MessageBoxHistoryAuthor } from '@app/contracts';
import assert from 'node:assert/strict';
import type { InboundHttpFixture } from './inbound-ingest-http.js';
async function observeCommitted(f: InboundHttpFixture, tenantId: string): Promise<void> {
  const rows = await f.gateway.auth.database.admin.query<{ n: number }>(
    'SELECT count(*)::int AS n FROM messaging.inbound_inbox WHERE tenant_id=$1',
    [tenantId],
  );
  assert.equal(rows.rows[0]?.n, 1);
  const media = await f.gateway.auth.database.admin.query<{ n: number }>(
    'SELECT count(*)::int AS n FROM media.attachments WHERE tenant_id=$1 AND job_id IS NOT NULL',
    [tenantId],
  );
  assert.equal(media.rows[0]?.n, 1);
  const intents = await f.gateway.auth.database.admin.query<{ n: number }>(
    'SELECT count(*)::int n FROM messaging.change_intents WHERE tenant_id=$1',
    [tenantId],
  );
  assert.equal(intents.rows[0]?.n, 1);
}
export async function inboundInitialCases(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await f.seed();
  const credential = f.register(f.reference(c.scenario.actor.tenantId));
  f.state.page = c.page;
  assert.equal((await f.http('invalid')).status, 409);
  assert.equal(f.state.polls, 0);
  results.push('HTTP anonymous/forged runtime credential denied before poll');
  f.state.beforeAck = () => observeCommitted(f, c.origin.tenantId);
  const first = await f.http(credential);
  assert.equal(first.status, 201, JSON.stringify(first.body));
  assert.equal(f.state.acks, 1);
  results.push(
    'actual AppModule HTTP and genuine020027044 admission: atomic inbox/message/descriptor/job/checkpoint visible before native ACK',
  );
  const replay = await f.http(credential);
  assert.equal(replay.status, 201, JSON.stringify(replay.body));
  const rows = await f.gateway.auth.database.admin.query<{ n: number }>(
    'SELECT count(*)::int AS n FROM messaging.messages WHERE tenant_id=$1',
    [c.origin.tenantId],
  );
  assert.equal(rows.rows[0]?.n, 1);
  assert.equal(f.state.cursor, c.page.next_cursor);
  results.push(
    'opaque committed resume and event replay preserve one canonical message and Media job',
  );
  const message = await f.gateway.auth.database.admin.query<{
    external_id: string;
    author: unknown;
    source: string;
    session_id: string | null;
  }>('SELECT external_id,author,source,session_id FROM messaging.messages WHERE tenant_id=$1', [
    c.origin.tenantId,
  ]);
  const stored = message.rows[0];
  assert(stored);
  const author = MessageBoxHistoryAuthor.parse(stored.author);
  assert.equal(author.kind, 'peer');
  assert.equal(author.user_id, null);
  assert.equal(stored.external_id, '00090071992547409930002');
  assert.equal(stored.session_id, null);
  results.push(
    'signed/large external IDs preserved as literal strings; no fabricated service user/session',
  );
}
