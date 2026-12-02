import { randomUUID } from 'node:crypto';
import { beforeAll, afterAll, expect, it } from 'vitest';
import { z } from 'zod';
import { MessageBoxHistoryMessage, MessageBoxHistorySessionEvent } from '@app/contracts';
import { openHistoryHttpFixture } from '../fixtures/history-http.js';
import { historyCutoff, historyStamp } from '../fixtures/history-seed.js';
let f: Awaited<ReturnType<typeof openHistoryHttpFixture>>;
beforeAll(async () => {
  f = await openHistoryHttpFixture();
});
afterAll(async () => {
  await f.close();
});

it('projects persisted statuses, author snapshots and signed external sender IDs without unknown fields', async () => {
  const s = await f.seed(),
    subject = await f.seedState.subject(s, { conversationKind: 'group' });
  const expected = await f.datasets.statusMessages(s, subject);

  const page = await f.page(await f.get(s, subject.id));
  const messages = z.array(MessageBoxHistoryMessage).parse(page.items);
  expect(
    messages.map(({ id, status, external_message_id: externalId }) => ({
      id,
      status,
      external_message_id: externalId,
    })),
  ).toEqual(expected);
  expect(messages).toMatchObject(
    expected.map((row) => ({
      ...row,
      conversation_kind: 'group',
      direction: 'outbound',
      source: 'local',
      account: { id: f.seedState.account(s), messenger: 'telegram', name: 'History telegram' },
      author: { kind: 'user', user_id: s.targetId, display_name: 'Stored author name' },
      sender: {
        external_peer_id: '-9007199254740993',
        username: 'stored_peer',
        phone: '+10000000',
      },
    })),
  );
  expect(JSON.stringify(page)).not.toContain('strip-me');
});
it('distinguishes actual session actors from owner and preserves absent actors as null', async () => {
  const s = await f.seed(),
    subject = await f.seedState.subject(s, { accountIds: [] });
  const named = await f.seedState.session(s, subject, { ownerId: s.targetId });
  const anonymous = await f.seedState.session(s, subject, { startedBy: null, endedBy: null });
  const actorName = await f.seedState.actorName(s, s.actorId);
  const page = await f.page(await f.get(s, subject.id));
  expect(page.items).toHaveLength(4);
  const events = z.array(MessageBoxHistorySessionEvent).parse(page.items);
  const actor = { id: s.actorId, display_name: actorName };
  expect(events).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: named + ':start',
        owner_user_id: s.targetId,
        group_id: subject.groupId,
        actor,
        close_reason: null,
      }),
      expect.objectContaining({
        id: named + ':end',
        owner_user_id: s.targetId,
        group_id: subject.groupId,
        actor,
        close_reason: 'closed',
      }),
      expect.objectContaining({
        id: anonymous + ':start',
        owner_user_id: s.actorId,
        group_id: subject.groupId,
        actor: null,
        close_reason: null,
      }),
      expect.objectContaining({
        id: anonymous + ':end',
        owner_user_id: s.actorId,
        group_id: subject.groupId,
        actor: null,
        close_reason: 'closed',
      }),
    ]),
  );
});
it.each([
  {
    label: 'poll',
    content: {
      kind: 'poll',
      question: 'Question?',
      options: ['One', 'Two'],
      selectable_options_count: 1,
    },
  },
  {
    label: 'contacts',
    content: {
      kind: 'contacts',
      items: [{ display_name: 'Synthetic contact', vcard: 'BEGIN:VCARD\nEND:VCARD' }],
    },
  },
  {
    label: 'location named',
    content: {
      kind: 'location',
      latitude: 55.75,
      longitude: 37.61,
      name: 'Place',
      address: 'Address',
    },
  },
  {
    label: 'location explicit nulls R1',
    content: { kind: 'location', latitude: 0, longitude: 0, name: null, address: null },
  },
])('retains known structured content $label', async ({ content }) => {
  const s = await f.seed(),
    subject = await f.seedState.subject(s);
  const id = await f.seedState.message(s, subject, {
    content: { ...content, native_url: 'strip-me' },
    text: 'Caption',
  });

  const page = await f.page(await f.get(s, subject.id));
  const message = MessageBoxHistoryMessage.parse(page.items[0]);
  expect(message.id).toBe(id);
  expect(message.content).toEqual({ ...content, text: 'Caption' });
  expect(JSON.stringify(page)).not.toContain('strip-me');
});
it('returns safe unsupported content for an actually unknown stored kind', async () => {
  const s = await f.seed(),
    subject = await f.seedState.subject(s);
  await f.seedState.message(s, subject, {
    source: 'future-source',
    content: { kind: 'future-native-kind', payload: 'strip-me' },
    text: 'Fallback caption',
  });
  const page = await f.page(await f.get(s, subject.id));
  expect(MessageBoxHistoryMessage.parse(page.items[0])).toMatchObject({
    source: 'unknown',
    content: { kind: 'unsupported', text: 'Fallback caption' },
    attachments: [],
  });
  expect(JSON.stringify(page)).not.toContain('strip-me');
});
it('uses actual V3 Unicode codepoint bounds rather than UTF16 or grapheme length', async () => {
  const s = await f.seed(),
    subject = await f.seedState.subject(s);
  const question = '😀'.repeat(4096);
  await f.seedState.message(s, subject, {
    content: { kind: 'poll', question, options: ['Option'] },
  });
  const page = await f.page(await f.get(s, subject.id));
  expect(MessageBoxHistoryMessage.parse(page.items[0]).content).toMatchObject({
    kind: 'poll',
    question,
  });
});
it.each([
  { kind: 'poll', question: '😀'.repeat(4097), options: ['Option'] },
  { kind: 'contacts', items: [{ display_name: 'Contact', vcard: '' }] },
  { kind: 'location', latitude: 91, longitude: 0 },
])('fails closed for malformed known structured content $kind', async (content) => {
  const s = await f.seed(),
    subject = await f.seedState.subject(s);
  await f.seedState.message(s, subject, { content });
  await f.error(await f.get(s, subject.id), 503, 'DEPENDENCY_UNAVAILABLE');
});
it('returns only actual owning Media attachment IDs and kinds without bytes or download URLs', async () => {
  const s = await f.seed(),
    subject = await f.seedState.subject(s);
  const messageId = await f.seedState.message(s, subject, { text: null });
  const event = z
    .object({ status: z.literal('found'), attachmentIds: z.array(z.uuid()).length(2) })
    .parse(
      await f.http.attachment(s, {
        subjectId: subject.id,
        messageId,
        kinds: ['image', 'document'],
      }),
    );
  const before = await f.state.snapshot(s.tenantId);
  const page = await f.page(await f.get(s, subject.id));
  const message = MessageBoxHistoryMessage.parse(page.items[0]);
  expect(message.attachments.map((item) => item.id).sort()).toEqual(
    [...event.attachmentIds].sort(),
  );
  expect(message.attachments.map((item) => item.kind).sort()).toEqual(['document', 'image']);
  expect(message.content).toEqual({ kind: 'attachments', text: null });
  expect(await f.state.snapshot(s.tenantId)).toEqual(before);
});
it.each(['inbound', 'outbound'] as const)(
  'applies the genuine cutoff inclusively for %s',
  async (direction) => {
    const s = await f.seed(),
      subject = await f.seedState.subject(s);
    await f.seedState.message(s, subject, {
      direction,
      occurredAt: '2026-11-08T23:59:59.999999+00:00',
    });
    const at = await f.seedState.message(s, subject, { direction, occurredAt: historyCutoff });
    const after = await f.seedState.message(s, subject, { direction, occurredAt: historyStamp });
    const page = await f.page(await f.get(s, subject.id));
    expect(page.items.map((item) => item.id)).toEqual([at, after]);
  },
);
it('keeps preserved history for disabled and archived accounts', async () => {
  const s = await f.seed(),
    subject = await f.seedState.subject(s);
  const id = await f.seedState.message(s, subject);
  await f.access.database.admin.query(
    'UPDATE connections.accounts SET enabled=false,archived=true WHERE tenant_id=$1 AND id=$2',
    [s.tenantId, f.seedState.account(s)],
  );
  const page = await f.page(await f.get(s, subject.id));
  expect(page.items.map((item) => item.id)).toEqual([id]);
});
it('fails on relevant missing cutoff while permitting an unselected messenger with null cutoff', async () => {
  const s = await f.seed(),
    subject = await f.seedState.subject(s, { accountIds: s.accountIds });
  const id = await f.seedState.message(s, subject);
  await f.access.database.admin.query(
    'UPDATE connections.accounts SET accept_messages_after=NULL WHERE tenant_id=$1 AND id=$2',
    [s.tenantId, f.seedState.account(s, 1)],
  );
  const page = await f.page(await f.get(s, subject.id, 'messenger=telegram'));
  expect(page.items.map((item) => item.id)).toEqual([id]);
  await f.error(await f.get(s, subject.id), 503, 'DEPENDENCY_UNAVAILABLE');
  await f.error(await f.get(s, subject.id, 'messenger=whatsapp'), 503, 'DEPENDENCY_UNAVAILABLE');
});
it('loads Media ownership facts only for selected rows and detects a missing descriptor on continuation', async () => {
  const s = await f.seed(),
    dataset = await f.datasets.messagesOnly(s, 51);
  const oldest = z.object({ id: z.uuid() }).parse(dataset.facts[0]);
  await f.access.database.admin.query(
    'UPDATE messaging.messages SET attachment_ids=ARRAY[$3::uuid] WHERE tenant_id=$1 AND id=$2',
    [s.tenantId, oldest.id, randomUUID()],
  );
  const page = await f.page(await f.get(s, dataset.subject.id));
  expect(page.items).toHaveLength(50);
  expect(page.items.some((item) => item.id === oldest.id)).toBe(false);
  await f.error(
    await f.get(s, dataset.subject.id, f.continuation(page, 'older')),
    503,
    'DEPENDENCY_UNAVAILABLE',
  );
});
