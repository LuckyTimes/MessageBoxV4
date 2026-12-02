import { randomUUID } from 'node:crypto';
import type { PolicyScenario } from '../fixtures/user-group-policy.js';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { openBindingHttpFixture, type BindingHttpFixture } from '../fixtures/binding-http.js';
let f: BindingHttpFixture;
beforeAll(async () => {
  f = await openBindingHttpFixture();
});
afterAll(async () => {
  await f.close();
});
function history(row: Readonly<Record<string, unknown>>) {
  const { subject_id: subject, ...immutable } = row;
  return { subject, immutable };
}
async function namespaceSeed(s: PolicyScenario, externalConversation: string) {
  const externalMessage = randomUUID();
  const first = await f.seedState.subject(s, { externalId: externalConversation });
  const second = await f.seedState.subject(s, {
    accountId: s.accountIds[1],
    externalId: externalConversation,
  });
  const untouched = await f.seedState.subject(s, { accountId: first.accountId });
  const targetA = await f.seedState.subject(s, { kind: 'contact' });
  const targetB = await f.seedState.subject(s, { kind: 'contact' });
  const closed = await f.seedState.responsibility(s, first, { ended: true });
  await f.seedState.message(s, first, {
    externalId: externalMessage,
    sessionId: closed,
    groupId: first.groupId,
    attachment: true,
  });
  await f.seedState.message(s, second, { externalId: externalMessage, attachment: true });
  await f.seedState.message(s, untouched, { externalId: externalMessage, attachment: true });
  return { first, second, untouched, targetA, targetB, externalConversation };
}
async function namespaceRoutes(
  s: PolicyScenario,
  seed: Awaited<ReturnType<typeof namespaceSeed>>,
  messages: Readonly<{
    before: readonly Record<string, unknown>[];
    after: readonly Record<string, unknown>[];
  }>,
) {
  const { first, second, untouched, targetA, targetB, externalConversation } = seed;
  const { before, after } = messages;
  const routes = await f.state.rows(s.tenantId, 'messaging.conversations');
  expect(routes.find((row) => row['id'] === first.conversationId)).toMatchObject({
    subject_id: targetA.id,
    external_id: externalConversation,
    account_id: first.accountId,
  });
  expect(routes.find((row) => row['id'] === second.conversationId)).toMatchObject({
    subject_id: targetB.id,
    external_id: externalConversation,
    account_id: second.accountId,
  });
  expect(routes.find((row) => row['id'] === untouched.conversationId)).toMatchObject({
    subject_id: untouched.id,
  });
  expect(after.find((row) => row['conversation_id'] === untouched.conversationId)).toEqual(
    before.find((row) => row['conversation_id'] === untouched.conversationId),
  );
  expect(await f.state.rows(s.tenantId, 'messaging.dialog_commands')).toHaveLength(2);
}
function namespaceMedia(
  seed: Awaited<ReturnType<typeof namespaceSeed>>,
  before: readonly Record<string, unknown>[],
  after: readonly Record<string, unknown>[],
) {
  const expected = before.map((row) => {
    if (row['conversation_id'] === seed.first.conversationId)
      return { ...row, subject_id: seed.targetA.id, dialog_generation: 8 };
    if (row['conversation_id'] === seed.second.conversationId)
      return { ...row, subject_id: seed.targetB.id, dialog_generation: 8 };
    return row;
  });
  const ordered = (rows: readonly Record<string, unknown>[]) =>
    [...rows].sort((a, b) => String(a['id']).localeCompare(String(b['id'])));
  expect(ordered(after)).toEqual(ordered(expected));
}
it('preserves account conversation and chat message namespaces through two actual bindings', async () => {
  const s = await f.seed(),
    seed = await namespaceSeed(s, randomUUID());
  const before = await f.state.rows(s.tenantId, 'messaging.messages');
  const closedBefore = await f.state.rows(s.tenantId, 'messaging.responsibilities');
  const mediaBefore = await f.state.rows(s.tenantId, 'media.attachments');
  await f.bound(await f.post(s, seed.first, f.payload(seed.first, seed.targetA)));
  await f.bound(await f.post(s, seed.second, f.payload(seed.second, seed.targetB)));
  const after = await f.state.rows(s.tenantId, 'messaging.messages');
  const sorted = (rows: readonly Record<string, unknown>[]) =>
    rows
      .map((row) => history(row).immutable)
      .sort((a, b) => String(a['id']).localeCompare(String(b['id'])));
  expect(sorted(after)).toEqual(sorted(before));
  expect(after).toHaveLength(3);
  await namespaceRoutes(s, seed, { before, after });
  expect(await f.state.rows(s.tenantId, 'messaging.responsibilities')).toEqual(closedBefore);
  const media = await f.state.rows(s.tenantId, 'media.attachments');
  namespaceMedia(seed, mediaBefore, media);
});
it('creates two distinct same-name same-phone contacts in the same tenant without merging', async () => {
  const s = await f.seed(),
    first = await f.seedState.subject(s),
    second = await f.seedState.subject(s);
  const target = {
    kind: 'new',
    display_name: 'Same synthetic name',
    phones: [{ number: '+10000000' }],
  };
  const a = await f.bound(await f.post(s, first, f.payload(first, null, { target })));
  const b = await f.bound(await f.post(s, second, f.payload(second, null, { target })));
  if (a.status !== 'bound' || b.status !== 'bound')
    throw new Error('Missing actual binding result');
  expect(a.outcome.target_subject_id).not.toBe(b.outcome.target_subject_id);
  expect(await f.state.rows(s.tenantId, 'messaging.contacts')).toHaveLength(2);
  expect(await f.state.rows(s.tenantId, 'messaging.dialog_commands')).toHaveLength(2);
  expect(a.contact.display_name).toBe(b.contact.display_name);
  expect(a.contact.phones).toEqual(b.contact.phones);
});
