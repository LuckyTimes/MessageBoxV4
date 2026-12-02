import { randomUUID } from 'node:crypto';
import { beforeEach, expect, it } from 'vitest';
import { MessageBoxApiError } from '@app/contracts';
import {
  openDialogListAttachmentFixture,
  type DialogListAttachmentFixture,
} from '../fixtures/dialog-list-attachments.js';
let f: DialogListAttachmentFixture;
beforeEach(async () => {
  const fixture = await openDialogListAttachmentFixture();
  f = fixture;
  return () => fixture.close();
});
it('records actual owning descriptor bindings and exposes a textless visible reference without read effects', async () => {
  const s = await f.seed(),
    subjectId = await f.state.subject(s);
  const message = await f.state.message(s, subjectId, { text: null });
  expect((await f.list(s)).items[0]?.preview?.has_attachments).toBe(false);
  const result = await f.record(s, message);
  expect(result).toMatchObject({ status: 'found', messageId: message.messageId, count: 1 });
  expect(result.attachmentIds).toHaveLength(1);
  expect(await f.state.records(s)).toEqual([
    expect.objectContaining({
      id: result.attachmentIds?.[0],
      message_id: message.messageId,
      subject_id: subjectId,
      conversation_id: message.conversationId,
      account_id: message.accountId,
      dialog_generation: '7',
      kind: 'document',
    }),
  ]);
  const before = await f.state.snapshot(s);
  expect((await f.list(s)).items[0]).toMatchObject({
    preview: { id: message.messageId, text: null, has_attachments: true },
    unassigned_count: 1,
    unread_count: 1,
  });
  expect(await f.state.snapshot(s)).toEqual(before);
});
it('uses canonical empty references rather than interpreting unknown private content or inventing a preview', async () => {
  const s = await f.seed(),
    subjectId = await f.state.subject(s),
    fake = randomUUID();
  await f.state.message(s, subjectId, {
    text: null,
    content: { attachments: [{ id: fake }], private_secret: 'SYNTHETIC_PRIVATE' },
  });
  const empty = await f.state.subject(s, 'Empty contact');
  const result = await f.list(s);
  expect(result.items.find((row) => row.id === subjectId)?.preview).toMatchObject({
    text: null,
    has_attachments: false,
  });
  expect(result.items.find((row) => row.id === empty)?.preview).toBeNull();
  expect(JSON.stringify(result)).not.toContain(fake);
  expect(JSON.stringify(result)).not.toContain('SYNTHETIC_PRIVATE');
  expect(await f.state.records(s)).toEqual([]);
});
it('preserves multiple recorded kinds without claiming bytes availability or an outgoing editor', async () => {
  const s = await f.seed(),
    message = await f.state.message(s, await f.state.subject(s));
  const result = await f.base.http.attachment(s, {
    subjectId: message.subjectId,
    messageId: message.messageId,
    kinds: ['image', 'unsupported', 'voice'],
  });
  expect(result).toMatchObject({ status: 'found', count: 1 });
  expect(result.attachmentIds).toHaveLength(3);
  expect((await f.state.records(s)).map((row) => row['kind']).sort()).toEqual([
    'image',
    'unsupported',
    'voice',
  ]);
  expect((await f.list(s)).items[0]?.preview?.has_attachments).toBe(true);
});
it('keeps hidden newest recorded references out of preview ordering counts search and an existing continuation', async () => {
  const s = await f.seed(),
    visible = await f.state.page(s),
    first = await f.list(s);
  if (!first.next_cursor) throw new Error('Expected real continuation');
  const next = '?cursor=' + encodeURIComponent(first.next_cursor);
  const tail = await f.list(s, next);
  const hidden = await f.state.message(s, visible.subjectId, {
    hidden: true,
    text: 'HIDDEN_ATTACHMENT_WORD',
    occurredAt: '2040-01-01T00:00:00Z',
    conversation: visible,
  });
  expect(await f.record(s, hidden)).toMatchObject({ status: 'found' });
  expect((await f.list(s)).items).toEqual(first.items);
  expect((await f.list(s, next)).items).toEqual(tail.items);
  expect((await f.list(s, '?q=HIDDEN_ATTACHMENT_WORD')).items).toEqual([]);
  const serialized = JSON.stringify(await f.list(s));
  expect(serialized).not.toContain(hidden.messageId);
  expect(serialized).not.toContain('HIDDEN_ATTACHMENT_WORD');
});
it('expires the visible fingerprint when a real recorded reference appears and accepts a new snapshot', async () => {
  const s = await f.seed(),
    message = await f.state.page(s),
    first = await f.list(s);
  if (!first.next_cursor) throw new Error('Expected real continuation');
  expect(await f.record(s, message)).toMatchObject({ status: 'found' });
  const stale = await f.base.http.dialogList(s, '?cursor=' + encodeURIComponent(first.next_cursor));
  expect(stale.status).toBe(409);
  expect(MessageBoxApiError.parse(await stale.json()).error.code).toBe('CURSOR_EXPIRED');
  expect((await f.list(s)).items[0]?.preview?.has_attachments).toBe(true);
});
it('keeps actual tenant B descriptors and identical external identities outside tenant A presence', async () => {
  const a = await f.seed(),
    b = await f.seed();
  const own = await f.state.message(a, await f.state.subject(a)),
    foreign = await f.state.message(b, await f.state.subject(b));
  await f.base.access.database.admin.query(
    'UPDATE messaging.conversations SET external_id=$1 WHERE id=ANY($2::uuid[])',
    ['SameOpaquePeer', [own.conversationId, foreign.conversationId]],
  );
  expect(await f.record(b, foreign)).toMatchObject({ status: 'found' });
  const result = await f.list(a);
  expect(result.items.map((row) => row.id)).toEqual([own.subjectId]);
  expect(result.items[0]?.preview?.has_attachments).toBe(false);
  expect(JSON.stringify(result)).not.toContain(foreign.messageId);
  expect(await f.state.records(a)).toEqual([]);
});
it('rejects an already nonempty association before staging any additional descriptor', async () => {
  const s = await f.seed(),
    message = await f.state.message(s, await f.state.subject(s));
  expect(await f.record(s, message)).toMatchObject({ status: 'found' });
  const before = await f.state.snapshot(s);
  expect(await f.record(s, message)).toMatchObject({
    status: 'rejected',
    errorCode: 'ASSIGNMENT_CONFLICT',
    count: 0,
  });
  expect(await f.state.snapshot(s)).toEqual(before);
});
it('checks the actual subject and message binding before any Media stage', async () => {
  const s = await f.seed(),
    message = await f.state.message(s, await f.state.subject(s));
  const other = await f.state.subject(s),
    before = await f.state.snapshot(s);
  expect(
    await f.base.http.attachment(s, {
      subjectId: other,
      messageId: message.messageId,
      kinds: ['document'],
    }),
  ).toMatchObject({ status: 'rejected', errorCode: 'RESOURCE_UNAVAILABLE', count: 0 });
  expect(
    await f.base.http.attachment(s, {
      subjectId: message.subjectId,
      messageId: randomUUID(),
      kinds: ['document'],
    }),
  ).toMatchObject({ status: 'rejected', errorCode: 'RESOURCE_UNAVAILABLE', count: 0 });
  expect(await f.state.snapshot(s)).toEqual(before);
});
it.each([
  ['forged-receipt', 'ACCESS_DENIED', 1],
  ['wrong-binding', 'ACCESS_DENIED', 1],
  ['wrong-tenant', 'ACCESS_DENIED', 1],
  ['reused-receipt', 'ACCESS_DENIED', 1],
  ['foreign-scope', 'ACCESS_DENIED', 1],
  ['closed-scope', 'DEPENDENCY_UNAVAILABLE', 1],
  ['sql-failure', 'DEPENDENCY_UNAVAILABLE', 1],
  ['forbidden-message-write', 'DEPENDENCY_UNAVAILABLE', 1],
  ['missing-subject-lock', 'DEPENDENCY_UNAVAILABLE', 0],
  ['missing-message-lock', 'DEPENDENCY_UNAVAILABLE', 0],
] as const)(
  'rejects %s with genuine scope rollback and a fresh successful owner operation',
  async (mode, errorCode, count) => {
    const s = await f.seed(),
      message = await f.state.message(s, await f.state.subject(s));
    const before = await f.state.snapshot(s);
    expect(await f.record(s, message, mode)).toMatchObject({
      status: 'rejected',
      errorCode,
      count,
    });
    expect(await f.state.snapshot(s)).toEqual(before);
    expect(await f.record(s, message)).toMatchObject({ status: 'found', count: 1 });
    expect((await f.list(s)).items[0]?.preview?.has_attachments).toBe(true);
  },
);
