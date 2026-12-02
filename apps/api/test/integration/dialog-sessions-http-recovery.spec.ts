import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxApiError } from '@app/contracts';
import { openSessionHttpFixture, type SessionHttpFixture } from '../fixtures/session-http.js';
let f: SessionHttpFixture;
beforeAll(async () => {
  f = await openSessionHttpFixture();
});
afterAll(async () => {
  await f.close();
});
function command(extra: Readonly<Record<string, unknown>> = {}): Readonly<Record<string, unknown>> {
  return {
    action: 'start',
    idempotency_key: randomUUID(),
    expected_version: 0,
    dialog_generation: 7,
    ...extra,
  };
}
async function error(response: Response, status: number, code?: string): Promise<void> {
  expect(response.status).toBe(status);
  const parsed = MessageBoxApiError.parse(await response.json());
  if (code !== undefined) expect(parsed.error.code).toBe(code);
}
it('reads none, visible active and hidden active without any writes or implicit claim', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s),
    before = await f.state.snapshot(s);
  expect((await f.current(s, subject.id)).responsibility).toEqual({ state: 'none' });
  expect(await f.state.snapshot(s)).toEqual(before);
  const hidden = s.groupIds[1];
  if (!hidden) throw new Error('Missing hidden group');
  await f.state.responsibility(s, subject, { group: hidden });
  const hiddenBefore = await f.state.snapshot(s);
  expect((await f.current(s, subject.id)).responsibility).toBeNull();
  expect(await f.state.snapshot(s)).toEqual(hiddenBefore);
  const admin = await f.other(s);
  expect((await f.current(admin, subject.id)).responsibility).toMatchObject({
    state: 'active',
    owner_user_id: s.actorId,
    group_id: hidden,
  });
});

it('attaches only initial pending or matching history and preserves author, incompatible history and existing sessions', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s, true),
    otherSubject = await f.state.subject(s);
  const previous = await f.state.responsibility(s, subject, { group: s.groupIds[1], ended: true });
  const initial = await f.state.message(s, subject),
    matching = await f.state.message(s, subject, { historyGroupId: subject.groupId });
  const incompatible = await f.state.message(s, subject, { historyGroupId: s.groupIds[1] });
  const already = await f.state.message(s, subject, {
    historyGroupId: s.groupIds[1],
    sessionId: previous,
  });
  const moved = await f.state.message(s, subject, { conversation: otherSubject });
  const before = await f.state.messages(s);
  const result = await f.successful(
    await f.command(s, subject, command({ group_id: subject.groupId })),
  );
  if (result.current.responsibility?.state !== 'active')
    throw new Error('Expected actual responsibility');
  const current = result.current.responsibility,
    after = await f.state.messages(s);
  for (const id of [initial, matching])
    expect(after.find((row) => row['id'] === id)).toMatchObject({
      session_id: current.session_id,
      history_group_id: subject.groupId,
    });
  for (const id of [incompatible, already, moved])
    expect(after.find((row) => row['id'] === id)).toEqual(before.find((row) => row['id'] === id));
  expect(after.map((row) => row['author'])).toEqual(before.map((row) => row['author']));
});

it.each([
  [{ expected_version: 1 }, 'VERSION_CONFLICT'],
  [{ dialog_generation: 8 }, 'GENERATION_CONFLICT'],
  [{ expected_assignment_version: 1 }, 'ASSIGNMENT_CONFLICT'],
] as const)('rejects stale expected state %j without writes', async (extra, code) => {
  const s = await f.seed(),
    subject = await f.state.subject(s),
    before = await f.state.snapshot(s);
  await error(await f.command(s, subject, command(extra)), 409, code);
  expect(await f.state.snapshot(s)).toEqual(before);
});

it('rejects malformed, unknown-field, query, Bearer and original-CSRF input without mutation', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s),
    before = await f.state.snapshot(s);
  await error(await f.command(s, subject, command({ extra: true })), 400);
  await error(await f.command(s, subject, command({ expected_assignment_version: null })), 400);
  await error(await f.http.session(s, subject.id, '?claim=true'), 400);
  await error(await f.command(s, subject, command(), { 'x-csrf-token': 'wrong' }), 403);
  await error(await f.command(s, subject, command(), { authorization: 'Bearer forbidden' }), 403);
  expect(await f.state.snapshot(s)).toEqual(before);
});
