import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  openContactDetailsFixture,
  type ContactDetailsFixture,
} from '../fixtures/contact-details.js';

let fixture: ContactDetailsFixture;
beforeAll(async () => {
  fixture = await openContactDetailsFixture();
});
afterAll(async () => {
  await fixture.close();
});

it('preserves provider/account namespaces, all stored kinds and only safe identity fields', async () => {
  const s = await fixture.seed();
  const id = await fixture.cards.contact(s);
  const inputs = [
    { messenger: 'telegram', kind: 'direct' },
    { messenger: 'whatsapp', kind: 'group' },
    { messenger: 'max', kind: 'channel' },
    { messenger: 'telegram', kind: 'unknown' },
  ] as const;
  const expected = [];
  for (const input of inputs)
    expected.push({ ...(await fixture.conversation(s, id, input)), ...input });
  const result = await fixture.read(s, id);
  expect(
    result?.conversations.map((row) => ({
      id: row.id,
      accountId: row.accountId,
      messenger: row.identity.messenger,
      kind: row.kind,
    })),
  ).toEqual(expected.sort((a, b) => a.id.localeCompare(b.id)));
  expect(
    result?.conversations.every((row) => row.externalConversationId === 'OpaquePeer-AbC'),
  ).toBe(true);
  expect(JSON.stringify(result?.conversations)).not.toContain('MUST_NOT_LEAK');
});
it('returns a group-visible contact without conversations', async () => {
  const s = await fixture.seed();
  expect((await fixture.read(s, await fixture.cards.contact(s)))?.conversations).toEqual([]);
});
it('returns none only when no active responsibility exists', async () => {
  const s = await fixture.seed();
  expect((await fixture.read(s, await fixture.cards.contact(s)))?.responsibility).toEqual({
    state: 'none',
  });
});
it('returns the exact historically readable active summary', async () => {
  const s = await fixture.seed();
  const id = await fixture.cards.contact(s);
  const active = await fixture.responsibility(s, id);
  expect((await fixture.read(s, id))?.responsibility).toEqual(active);
});
it('redacts all identifiers of a historically inaccessible active row', async () => {
  const s = await fixture.seed();
  const id = await fixture.cards.contact(s);
  const active = await fixture.responsibility(s, id, {
    groupId: await fixture.cards.group(s, false),
  });
  const result = await fixture.read(s, id);
  expect(result?.responsibility).toBeNull();
  expect(JSON.stringify(result)).not.toContain(active.sessionId);
  expect(JSON.stringify(result)).not.toContain(active.ownerUserId);
  expect(JSON.stringify(result)).not.toContain(active.groupId);
});
it('does not let own responsibility ownership override historical denial', async () => {
  const s = await fixture.seed();
  const id = await fixture.cards.contact(s);
  await fixture.responsibility(s, id, {
    groupId: await fixture.cards.group(s, false),
    ownerUserId: s.actorId,
  });
  expect((await fixture.read(s, id))?.responsibility).toBeNull();
});
it('does not project ended responsibilities as active', async () => {
  const s = await fixture.seed();
  const id = await fixture.cards.contact(s);
  await fixture.responsibility(s, id, { ended: true });
  expect((await fixture.read(s, id))?.responsibility).toEqual({ state: 'none' });
});
it('uses genuine tenant admin authority for historical visibility', async () => {
  const s = await fixture.seed('tenant_admin');
  const id = await fixture.cards.contact(s);
  const active = await fixture.responsibility(s, id, {
    groupId: await fixture.cards.group(s, false),
  });
  expect((await fixture.read(s, id))?.responsibility).toEqual(active);
});
it('allows null current group only with actual same-subject permitted account', async () => {
  const s = await fixture.seed();
  const id = await fixture.cards.contact(s, { groupId: null });
  await fixture.conversation(s, id, { permitted: true });
  expect((await fixture.read(s, id))?.id).toBe(id);
});
it('does not reuse another subject account association for a null-group contact', async () => {
  const s = await fixture.seed();
  await fixture.conversation(s, await fixture.cards.contact(s), { permitted: true });
  expect(await fixture.read(s, await fixture.cards.contact(s, { groupId: null }))).toBeNull();
});
it('checks current subject access before readable historical responsibility', async () => {
  const s = await fixture.seed();
  const id = await fixture.cards.contact(s, { groupId: await fixture.cards.group(s, false) });
  await fixture.responsibility(s, id);
  expect(await fixture.read(s, id)).toBeNull();
});
it('returns uniform null for a genuine foreign-tenant contact', async () => {
  const s = await fixture.seed();
  const other = await fixture.seed();
  expect(await fixture.read(s, await fixture.cards.contact(other))).toBeNull();
});
it('returns uniform null for a missing valid ID', async () => {
  expect(await fixture.read(await fixture.seed(), randomUUID())).toBeNull();
});
it('returns uniform null for a noncontact subject', async () => {
  const s = await fixture.seed();
  expect(
    await fixture.read(s, await fixture.cards.contact(s, { kind: 'conversation' })),
  ).toBeNull();
});
