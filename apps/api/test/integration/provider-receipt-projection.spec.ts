import { beforeAll, afterAll, beforeEach, afterEach, expect, it } from 'vitest';
import {
  openProviderReceiptFixture,
  type ProviderReceiptFixture,
} from '../fixtures/provider-receipt-fixture.js';
import { ProviderReceiptStorage } from '../fixtures/provider-receipt-storage-support.js';
import {
  ProviderBoundarySupport,
  type ProviderRoute,
} from '../fixtures/provider-receipt-boundary.js';
let f: ProviderReceiptFixture;
let storage: ProviderReceiptStorage;
let boundary: ProviderBoundarySupport;
let c: ProviderRoute;
let id: string;
let pageRoute: ProviderRoute;
let sequence = 400;
beforeAll(async () => {
  f = await openProviderReceiptFixture();
});
beforeAll(async () => {
  await f.prepareN2();
});
beforeAll(async () => {
  await f.start();
});
beforeAll(async () => {
  await f.loginOwner();
});
beforeAll(async () => {
  await f.loginAdmin();
  storage = new ProviderReceiptStorage(f);
  boundary = new ProviderBoundarySupport(f);
});
beforeAll(async () => {
  pageRoute = await boundary.route('499');
  const message = await boundary.message(pageRoute);
  await f.access.database.admin.query(
    "INSERT INTO messaging.messages(id,tenant_id,subject_id,conversation_id,account_id,history_group_id,occurred_at,external_id,direction,source,author,text,status) SELECT gen_random_uuid(),m.tenant_id,m.subject_id,m.conversation_id,m.account_id,m.history_group_id,m.occurred_at+n*interval '1 second','499:'||n::text,m.direction,m.source,m.author,m.text,m.status FROM messaging.messages m CROSS JOIN generate_series(11,63) n WHERE m.tenant_id=$1 AND m.id=$2",
    [f.key.tenantId, message],
  );
});
beforeEach(async () => {
  c = await boundary.route(String(++sequence));
  id = await boundary.message(c);
});
afterEach(async () => {
  try {
    await boundary.identity(c, {
      messenger: 'telegram',
      external_peer_id: c.peer,
      username: null,
      phone: null,
    });
  } finally {
    await f.restore();
  }
});
afterAll(async () => {
  await f.close();
});

it('PP01 outbound direct prefixed IDs below and equal maximum project read', async () => {
  const lower = await boundary.message(c, c.peer + ':9');
  await storage.advance(c.peer, 10);
  expect((await boundary.projection(c, id)).provider_read).toMatchObject({ state: 'read' });
  expect((await boundary.projection(c, lower)).provider_read).toMatchObject({ state: 'read' });
});
it('PP02 actual native peer differs from opaque conversation ID and still projects', async () => {
  expect(f.seed.history.route(c.subject).id).not.toBe(c.peer);
  await storage.advance(c.peer);
  expect((await boundary.projection(c, id)).provider_read).toMatchObject({ state: 'read' });
});
it('PP03 message above maximum remains null', async () => {
  await storage.advance(c.peer, 9);
  expect((await boundary.projection(c, id)).provider_read).toBeNull();
});
it('PP04 inbound group channel and other provider remain null', async () => {
  const incoming = await boundary.message(c, c.peer + ':8', 'inbound');
  await storage.advance(c.peer);
  expect((await boundary.projection(c, incoming)).provider_read).toBeNull();
  await boundary.kind(c, 'group');
  expect((await boundary.projection(c, id)).provider_read).toBeNull();
  await boundary.kind(c, 'channel');
  expect((await boundary.projection(c, id)).provider_read).toBeNull();
  await boundary.kind(c, 'direct');
  await f.access.database.admin.query(
    "UPDATE connections.accounts SET provider='whatsapp' WHERE tenant_id=$1 AND id=$2",
    [f.key.tenantId, f.key.accountId],
  );
  expect((await boundary.projection(c, id)).provider_read).toBeNull();
});
it('PP05 invalid numeric peer wrong messenger and null identity keep allowed history with null', async () => {
  await storage.advance(c.peer);
  for (const identity of [
    { messenger: 'telegram', external_peer_id: Number(c.peer), username: null, phone: null },
    { messenger: 'whatsapp', external_peer_id: c.peer, username: null, phone: null },
    null,
  ]) {
    await boundary.identity(c, identity);
    expect((await boundary.projection(c, id)).provider_read).toBeNull();
  }
});
it('PP07 legacyNULL provenance remains unknown', async () => {
  await storage.seed(c.peer, { maximum: 10, epoch: null, fingerprint: null });
  expect((await boundary.projection(c, id)).provider_read).toBeNull();
});
it('PP08 blocked epoch hides old provider fact without hiding restored readable route', async () => {
  await storage.advance(c.peer);
  await boundary.archive(c, true);
  await boundary.publish(c, await boundary.command(c, 'block'));
  await boundary.archive(c, false);
  expect((await boundary.projection(c, id)).provider_read).toBeNull();
});
it('PP09 reopened epoch hides prior provider fact', async () => {
  await storage.advance(c.peer);
  await boundary.cycle(c);
  expect((await boundary.projection(c, id)).provider_read).toBeNull();
});
it('PP10 actual logical native identity rotation hides old provider fact', async () => {
  await storage.advance(c.peer);
  await f.seed.account(f.key, 'binding');
  expect((await boundary.projection(c, id)).provider_read).toBeNull();
});
it('PP11 credential rotation alone preserves historical provider fact', async () => {
  await storage.advance(c.peer);
  await f.seed.account(f.key, 'credential');
  expect((await boundary.projection(c, id)).provider_read).toMatchObject({ state: 'read' });
});
it('PP12 disabled and archived account retain allowed historical provider fact', async () => {
  await storage.advance(c.peer);
  await f.seed.account(f.key, 'disabled');
  expect((await boundary.projection(c, id)).provider_read).toMatchObject({ state: 'read' });
  await f.seed.account(f.key, 'archived');
  expect((await boundary.projection(c, id)).provider_read).toMatchObject({ state: 'read' });
});
it('PP14 H cutoff and current ACL still restrict receipt-bearing messages', async () => {
  const hidden = await f.seed.history.message(f.principal, c.subject, {
    externalId: c.peer + ':8',
    direction: 'outbound',
    historyGroupId: f.seed.history.group(f.principal, 1),
  });
  const early = await f.seed.history.message(f.principal, c.subject, {
    externalId: c.peer + ':7',
    direction: 'outbound',
    occurredAt: '2026-11-08T12:00:00.000000+00:00',
  });
  await storage.advance(c.peer);
  const page = await boundary.history(c);
  expect(page.items.some((item) => item.id === hidden || item.id === early)).toBe(false);
  expect((await boundary.projection(c, id)).provider_read).toMatchObject({ state: 'read' });
  try {
    await f.access.database.admin.query(
      'UPDATE messaging.subjects SET current_group_id=$3 WHERE tenant_id=$1 AND id=$2',
      [f.key.tenantId, c.subject.id, f.seed.history.group(f.principal, 1)],
    );
    const response = await fetch(f.client.base + '/api/v1/subjects/' + c.subject.id + '/history', {
      headers: boundary.headers(f.principal),
      signal: AbortSignal.timeout(3500),
    });
    expect(response.status).toBe(404);
  } finally {
    await f.access.database.admin.query(
      'UPDATE messaging.subjects SET current_group_id=$3 WHERE tenant_id=$1 AND id=$2',
      [f.key.tenantId, c.subject.id, c.subject.groupId],
    );
  }
});
it('PP15 history pagination cursor and order preserve complete nullable projection', async () => {
  await storage.advance(pageRoute.peer, 40);
  const first = await boundary.history(pageRoute);
  expect(first.items).toHaveLength(50);
  expect(first.has_more).toBe(true);
  if (!first.older_cursor) throw Error('Actual history older cursor missing');
  const second = await boundary.history(
    pageRoute,
    '?direction=older&cursor=' + encodeURIComponent(first.older_cursor),
  );
  const items = [...second.items, ...first.items];
  expect(items).toHaveLength(54);
  expect(new Set(items.map((item) => item.id)).size).toBe(54);
  expect(second.has_more).toBe(false);
  for (const item of items) {
    if (item.kind !== 'message') throw Error('Unexpected session event');
    const native = Number(item.external_message_id?.split(':')[1]);
    expect(item.provider_read === null).toBe(native > 40);
  }
  const times = items.map((item) => item.occurred_at);
  expect(times).toEqual([...times].sort());
});
