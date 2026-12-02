import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { openDialogListFixture, type DialogListFixture } from '../fixtures/dialog-list.js';
import type { CardScenario } from '../fixtures/contact-facade.js';
import type { DialogListQuery } from '../../src/modules/messaging/application/dialog-list.js';

let fixture: DialogListFixture;
beforeAll(async () => {
  fixture = await openDialogListFixture();
});
afterAll(async () => {
  await fixture.close();
});
const seed = (role: 'manager' | 'tenant_admin' = 'manager') => fixture.seed(role);
const list = (scenario: CardScenario, query: Partial<DialogListQuery> = {}) =>
  fixture.list(scenario, query);
const message = (
  scenario: CardScenario,
  id: string,
  options: Readonly<{ direction?: 'inbound' | 'outbound'; hidden?: boolean; text?: string }> = {},
) => fixture.message(scenario, id, options);

it('retains accessible contacts without conversations and omits archived and current-hidden rows', async () => {
  const s = await seed();
  const visible = await fixture.cards.contact(s);
  const archived = await fixture.cards.contact(s);
  await fixture.cards.contact(s, { groupId: await fixture.cards.group(s, false) });
  await fixture.cards.access.database.admin.query(
    'UPDATE messaging.subjects SET archived_at=now() WHERE tenant_id=$1 AND id=$2',
    [s.tenantId, archived],
  );
  const result = await list(s);
  expect(result.items.map((row) => row.id)).toEqual([visible]);
  expect(result.items[0]?.preview).toBeNull();
  expect(result.items[0]?.conversations).toEqual([]);
});
it('aggregates multiple conversations once and strips unsafe provider identity fields', async () => {
  const s = await seed();
  const id = await fixture.cards.contact(s);
  await fixture.conversation(s, id, { permitted: true });
  await fixture.conversation(s, id, { permitted: true, kind: 'channel' });
  const result = await list(s);
  expect(result.items.map((row) => row.id)).toEqual([id]);
  expect(result.items[0]?.conversations).toHaveLength(2);
  expect(JSON.stringify(result)).not.toContain('MUST_NOT_LEAK');
});
it('requires a real same-subject account association for null current group', async () => {
  const s = await seed();
  const allowed = await fixture.cards.contact(s, { groupId: null });
  await fixture.cards.contact(s, { groupId: null });
  await fixture.conversation(s, allowed, { permitted: true });
  expect((await list(s)).items.map((row) => row.id)).toEqual([allowed]);
});
it('counts outgoing sessionless history as queue independently of unread', async () => {
  const s = await seed();
  const id = await fixture.cards.contact(s);
  await message(s, id, { direction: 'outbound' });
  const row = (await list(s, { mode: 'queue' })).items[0];
  expect(row?.id).toBe(id);
  expect(row?.unassigned_count).toBe(1);
  expect(row?.unread_count).toBe(0);
});
it('mine uses only visible current active owner without changing business rows', async () => {
  const s = await seed();
  const active = await fixture.cards.contact(s);
  await fixture.responsibility(s, active, { ownerUserId: s.actorId });
  await fixture.responsibility(s, await fixture.cards.contact(s), {
    ownerUserId: s.actorId,
    ended: true,
  });
  const before = await fixture.counts(s);
  expect((await list(s, { mode: 'mine' })).items.map((row) => row.id)).toEqual([active]);
  expect(await fixture.counts(s)).toEqual(before);
});
it('redacts hidden responsibility rather than treating it as absent or granting mine', async () => {
  const s = await seed();
  const id = await fixture.cards.contact(s);
  const hidden = await fixture.responsibility(s, id, {
    ownerUserId: s.actorId,
    groupId: await fixture.cards.group(s, false),
  });
  const result = await list(s);
  expect(result.items[0]?.responsibility).toBeNull();
  expect(JSON.stringify(result)).not.toContain(hidden.sessionId);
  expect((await list(s, { mode: 'mine' })).items).toEqual([]);
});
it('combines mode group account and visible preview search without narrowing preview', async () => {
  const s = await seed();
  const id = await fixture.cards.contact(s);
  await message(s, id);
  const other = await fixture.conversation(s, id, { permitted: true });
  const result = await list(s, {
    mode: 'queue',
    groupIds: [s.groupId],
    accountId: other.accountId,
    q: 'preview',
  });
  expect(result.items.map((row) => row.id)).toEqual([id]);
  expect(result.items[0]?.preview?.text).toBe('Visible preview');
});
it('refuses unauthorized group/account filters without revealing details', async () => {
  const s = await seed();
  await expect(list(s, { groupIds: [randomUUID()] })).rejects.toMatchObject({
    code: 'ACCESS_DENIED',
  });
  await expect(list(s, { accountId: randomUUID() })).rejects.toMatchObject({
    code: 'ACCESS_DENIED',
  });
});
it('does not expose a genuine other tenant with identical external conversation identity', async () => {
  const a = await seed();
  const b = await seed();
  const own = await fixture.cards.contact(a);
  await fixture.conversation(a, own, { permitted: true });
  const foreign = await fixture.cards.contact(b);
  await fixture.conversation(b, foreign, { permitted: true });
  expect((await list(a)).items.map((row) => row.id)).toEqual([own]);
});
it('retains admin historical visibility within its own organization', async () => {
  const s = await seed('tenant_admin');
  const id = await fixture.cards.contact(s);
  await message(s, id, { hidden: true });
  expect((await list(s)).items[0]?.preview?.text).toBe('Visible preview');
});
it('pages 51 equal-second previews without gaps and keeps hidden-newest continuation valid', async () => {
  const s = await seed();
  const ids: string[] = [];
  for (let index = 0; index < 51; index += 1) {
    const id = await fixture.cards.contact(s);
    ids.push(id);
    await message(s, id);
  }
  const first = await list(s);
  if (!first.next_cursor) throw new Error('Expected continuation');
  const next = await list(s, { cursor: first.next_cursor });
  const target = ids[0];
  if (!target) throw new Error('Expected subject');
  // Reuse an existing account: only hidden message content changes, not visible conversations.
  const conversation = first.items.flatMap((row) => row.conversations)[0];
  if (!conversation) throw new Error('Expected visible conversation');
  const subjectId = first.items.find((row) =>
    row.conversations.some((c) => c.id === conversation.id),
  )?.id;
  if (!subjectId) throw new Error('Expected owning subject');
  await fixture.cards.access.database.admin.query(
    'INSERT INTO messaging.messages(id,tenant_id,subject_id,conversation_id,account_id,history_group_id,direction,source,author,text,occurred_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11)',
    [
      randomUUID(),
      s.tenantId,
      subjectId,
      conversation.id,
      conversation.account_id,
      await fixture.cards.group(s, false),
      'inbound',
      'history',
      '{}',
      'HIDDEN_UNIQUE',
      '2040-01-01',
    ],
  );
  expect((await list(s)).items).toEqual(first.items);
  expect((await list(s, { q: 'HIDDEN_UNIQUE' })).items).toEqual([]);
  expect((await list(s, { cursor: first.next_cursor })).items).toEqual(next.items);
  expect([...first.items, ...next.items].map((row) => row.id)).toEqual([...ids].sort());
});
it('expires a continuation when any whitelisted visible row changes', async () => {
  const s = await seed();
  const ids: string[] = [];
  for (let index = 0; index < 51; index += 1) ids.push(await fixture.cards.contact(s));
  const first = await list(s);
  if (!first.next_cursor) throw new Error('Expected continuation');
  await fixture.cards.access.database.admin.query(
    'UPDATE messaging.subjects SET display_name=$3 WHERE tenant_id=$1 AND id=$2',
    [s.tenantId, ids[50], 'Changed visible name'],
  );
  await expect(list(s, { cursor: first.next_cursor })).rejects.toMatchObject({
    code: 'CURSOR_EXPIRED',
  });
});

it('sorts actual fractional seconds, null preview and negative epoch using source subject ordering', async () => {
  const s = await seed();
  const early = await fixture.cards.contact(s);
  const late = await fixture.cards.contact(s);
  const empty = await fixture.cards.contact(s);
  const negative = await fixture.cards.contact(s);
  await fixture.message(s, early, { occurredAt: '2020-01-01T00:00:00.100000Z' });
  await fixture.message(s, late, { occurredAt: '2020-01-01T00:00:00.900000Z' });
  await fixture.message(s, negative, { occurredAt: '1969-12-31T23:59:59.900000Z' });
  expect((await list(s)).items.map((row) => row.id)).toEqual([
    ...[early, late].sort(),
    empty,
    negative,
  ]);
});
it('chooses the full-precision latest message before integer-second subject sorting', async () => {
  const s = await seed();
  const id = await fixture.cards.contact(s);
  await fixture.message(s, id, { occurredAt: '2020-01-01T00:00:00.100000Z', text: 'earlier-only' });
  await fixture.message(s, id, { occurredAt: '2020-01-01T00:00:00.900000Z', text: 'latest' });
  expect((await list(s)).items[0]?.preview?.text).toBe('latest');
  expect((await list(s, { q: 'earlier-only' })).items).toEqual([]);
});
it.each(['manager', 'supervisor', 'tenant_admin', 'owner'] as const)(
  'uses actual %s membership without current or historical owning bypass',
  async (role) => {
    const s = await fixture.seedRole(role);
    const hidden = await fixture.cards.contact(s, { groupId: await fixture.cards.group(s, false) });
    const visible = await fixture.cards.contact(s);
    await fixture.responsibility(s, visible, {
      ownerUserId: s.actorId,
      groupId: await fixture.cards.group(s, false),
    });
    const admin = role === 'tenant_admin' || role === 'owner';
    const result = await list(s);
    expect(result.items.map((row) => row.id).sort()).toEqual(
      admin ? [hidden, visible].sort() : [visible],
    );
    expect(result.items.find((row) => row.id === visible)?.responsibility?.state).toBe(
      admin ? 'active' : undefined,
    );
  },
);
it('projects all same-subject channel metadata after G even without account group membership', async () => {
  const s = await seed();
  const id = await fixture.cards.contact(s);
  const conversation = await fixture.conversation(s, id);
  const row = (await list(s)).items[0];
  expect(row?.conversations.map((c) => c.id)).toEqual([conversation.id]);
  expect(row?.claim_group_ids).toEqual([]);
});
it('counts exact eligible assigned inbound receipts separately from queue', async () => {
  const s = await seed();
  const id = await fixture.cards.contact(s);
  const active = await fixture.responsibility(s, id, { ownerUserId: s.actorId });
  const inbound = await fixture.message(s, id, { sessionId: active.sessionId });
  await fixture.message(s, id, { sessionId: active.sessionId, direction: 'outbound' });
  expect((await list(s)).items[0]).toMatchObject({ unread_count: 1, unassigned_count: 0 });
  await fixture.receipt(s, active.sessionId, inbound.id, s.actorId);
  const before = await fixture.receiptCount(s);
  expect((await list(s)).items[0]).toMatchObject({ unread_count: 0, unassigned_count: 0 });
  expect(await fixture.receiptCount(s)).toBe(before);
});

it('checks admin group filters against the real public owning catalogue without existence disclosure', async () => {
  const s = await seed('tenant_admin');
  const foreign = await seed('tenant_admin');
  const id = await fixture.cards.contact(s);
  expect((await list(s, { groupIds: [s.groupId] })).items.map((row) => row.id)).toEqual([id]);
  for (const groupId of [randomUUID(), foreign.groupId])
    await expect(list(s, { groupIds: [groupId] })).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
});
