import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import {
  openMessageReadsFixture,
  type MessageReadsFixture,
  type ReadCase,
} from '../fixtures/message-reads-fixture.js';
import { ReadListFixture } from '../fixtures/message-reads-list.js';
import { historyStamp } from '../fixtures/history-seed.js';
let wide: Awaited<ReturnType<ReadListFixture['wide']>>;
let f: MessageReadsFixture, l: ReadListFixture, c: ReadCase;
beforeAll(async () => {
  f = await openMessageReadsFixture();
  l = new ReadListFixture(f);
});
beforeAll(async () => {
  await f.prepare();
});
beforeAll(async () => {
  await f.loginOwner();
});
beforeAll(async () => {
  await f.loginViewer();
});
beforeAll(async () => {
  wide = await l.wide();
});
beforeEach(async () => {
  c = await l.case();
});
afterEach(async () => {
  f.release();
  await f.restoreAccounts();
});
afterAll(async () => {
  await f.close();
});
it('L01 localread list and timeline agree at the microsecond cutoff', async () => {
  await l.cutoff(c, historyStamp);
  const before = await f.message(c, { occurredAt: '2026-11-09T12:00:00.123455+00:00' });
  const after = await f.message(c, { occurredAt: '2026-11-09T12:00:00.123457+00:00' });
  expect((await l.row(c)).unread_count).toBe(2);
  const ids = (await l.timeline(c)).items.map((x) => x.id);
  expect(ids).toContain(c.message);
  expect(ids).toContain(after);
  expect(ids).not.toContain(before);
  await f.http.ok(await f.post(c, f.body(c, [c.message, after])), [c.message, after], 0);
  expect((await l.row(c)).unread_count).toBe(0);
});
it('L02 relevant NULL cutoff returns explicit503', async () => {
  await l.cutoff(c, null);
  await f.http.deny(await l.get({ q: 'list-' + c.subject.id }), 503, 'DEPENDENCY_UNAVAILABLE');
});
it('L03 empty hidden outbound and alreadyread NULL accounts do not block count', async () => {
  await l.cutoff(c, null, 1);
  expect((await l.row(c)).unread_count).toBe(1);
  await f.message(c, {
    routeIndex: 1,
    sessionId: null,
    historyGroupId: f.seedState.group(f.owner, 1),
  });
  await f.message(c, { routeIndex: 1, direction: 'outbound' });
  const read = await f.message(c, { routeIndex: 2 });
  await f.http.ok(await f.post(c, f.body(c, [read])), [read], 1);
  await l.cutoff(c, null, 2);
  expect((await l.row(c)).unread_count).toBe(1);
});
it('L04 incoherent own route message cannot inflate unread', async () => {
  const other = await f.seedState.subject(f.owner),
    bad = await f.message(c);
  await f.access.database.admin.query(
    'UPDATE messaging.messages SET conversation_id=$3 WHERE tenant_id=$1 AND id=$2',
    [f.owner.tenantId, bad, f.seedState.route(other).id],
  );
  expect((await l.row(c)).unread_count).toBe(1);
});
it('L05 archived subject is excluded', async () => {
  await l.archive(c);
  expect((await l.page({ q: 'list-' + c.subject.id })).items).toEqual([]);
});
it('L06 exactowner receipts change count but GET writes nothing', async () => {
  await f.http.unchanged(c);
  expect((await l.row(c)).unread_count).toBe(1);
  await f.http.unchanged(c);
  await f.http.ok(await f.post(c), [c.message], 0);
  const effects = await f.http.effects(c);
  expect((await l.row(c)).unread_count).toBe(0);
  expect(await f.http.effects(c)).toEqual(effects);
});
it('L07 foreign and hidden facts cannot change authorized unread', async () => {
  const foreign = await l.foreign(),
    subject = await f.seedState.subject(foreign);
  await f.seedState.message(foreign, subject);
  await f.message(c, { sessionId: null, historyGroupId: f.seedState.group(f.owner, 1) });
  expect((await l.row(c)).unread_count).toBe(1);
});
it('L08 actual130 accounts produce complete snapshot without extra lock keys', async () => {
  const from = f.client.events.length;
  const page = await l.page({ q: wide.query });
  expect(page.items).toHaveLength(1);
  expect(page.items[0]?.unread_count).toBe(130);
  expect(page.items[0]?.conversations).toHaveLength(130);
  const attempts = f.client.events.slice(from).filter((x) => x.type === 'attempt');
  expect(attempts.length).toBeGreaterThan(0);
  expect(attempts.every((x) => x.first !== undefined && x.first >>> 16 === 10)).toBe(true);
});
it('L09 full authorized snapshot supports complete cursor continuation', async () => {
  const batch = await l.pages(),
    first = await l.page({ q: batch.query });
  expect(first.next_cursor).not.toBeNull();
  if (!first.next_cursor) throw new Error('Missing actual continuation');
  const second = await l.page({ q: batch.query, cursor: first.next_cursor });
  expect(second.next_cursor).toBeNull();
  expect([...first.items, ...second.items].map((x) => x.id).sort()).toEqual(batch.ids.sort());
});
it('L10 unread change invalidates fullsnapshot cursor fingerprint', async () => {
  const batch = await l.pages();
  await l.rename(c.subject.id, batch.query);
  const first = await l.page({ q: batch.query });
  if (!first.next_cursor) throw new Error('Missing actual continuation');
  await f.http.ok(await f.post(c), [c.message], 0);
  await f.http.deny(
    await l.get({ q: batch.query, cursor: first.next_cursor }),
    409,
    'CURSOR_EXPIRED',
  );
});
it('L11 hidden addition preserves visible snapshot cursor', async () => {
  const batch = await l.pages();
  await l.rename(c.subject.id, batch.query);
  const first = await l.page({ q: batch.query });
  if (!first.next_cursor) throw new Error('Missing actual continuation');
  const before = await l.page({ q: batch.query, cursor: first.next_cursor });
  await f.message(c, { sessionId: null, historyGroupId: f.seedState.group(f.owner, 1) });
  expect(await l.page({ q: batch.query, cursor: first.next_cursor })).toEqual(before);
});
it('L12 genuine owner bulk requiresT10X and ordinary history still requiresT20', async () => {
  await l.ownerFences(f.seedState.route(c.subject).accountId);
});
