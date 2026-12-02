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
it.each(['manager', 'supervisor', 'tenant_admin'] as const)(
  'starts for current-authorized %s without a send-policy gate',
  async (role) => {
    const s = await f.seed({ actorRole: role }),
      subject = await f.state.subject(s);
    await f.access.database.admin.query(
      "UPDATE access.user_send_policies SET mode='selected' WHERE tenant_id=$1 AND user_id=$2",
      [s.tenantId, s.actorId],
    );
    const result = await f.successful(await f.command(s, subject, command()));
    expect(result.current).toMatchObject({
      subject_id: subject.id,
      subject_version: 1,
      assignment_version: 0,
      dialog_generation: 7,
      responsibility: { state: 'active', owner_user_id: s.actorId, group_id: subject.groupId },
    });
    expect(result.outcome).toEqual({ subject_id: subject.id, version: 1 });
  },
);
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
it('uses only current actual conversation/group intersection for an initial unassigned claim', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s, true);
  expect((await f.current(s, subject.id)).claim_group_ids).toEqual([subject.groupId]);
  await error(await f.command(s, subject, command()), 422, 'CLAIM_GROUP_REQUIRED');
  await error(
    await f.command(s, subject, command({ group_id: s.groupIds[1] })),
    422,
    'CLAIM_GROUP_REQUIRED',
  );
  const result = await f.successful(
    await f.command(s, subject, command({ group_id: subject.groupId })),
  );
  expect(result.current).toMatchObject({
    current_group_id: subject.groupId,
    subject_version: 1,
    assignment_version: 1,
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
it('does not attach NULL-history rows for an already assigned subject', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s);
  const hidden = await f.state.message(s, subject),
    matching = await f.state.message(s, subject, { historyGroupId: subject.groupId });
  await f.successful(await f.command(s, subject, command()));
  const rows = await f.state.messages(s);
  expect(rows.find((row) => row['id'] === hidden)).toMatchObject({
    session_id: null,
    history_group_id: null,
  });
  expect(rows.find((row) => row['id'] === matching)).not.toHaveProperty('session_id', null);
});
it('starts once, keeps own-active new-key noop, and closes only the current owner even for admin', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s),
    admin = await f.other(s);
  const started = await f.successful(await f.command(s, subject, command()));
  const noop = await f.successful(await f.command(s, subject, command({ expected_version: 1 })));
  expect(noop.current).toEqual(started.current);
  await error(
    await f.command(admin, subject, command({ action: 'close', expected_version: 1 })),
    409,
    'OWNERSHIP_CHANGED',
  );
  await error(
    await f.command(
      s,
      subject,
      command({ action: 'close', expected_version: 1, session_id: randomUUID() }),
    ),
    409,
    'OWNERSHIP_CHANGED',
  );
  const closed = await f.successful(
    await f.command(s, subject, command({ action: 'close', expected_version: 1 })),
  );
  expect(closed.current).toMatchObject({ subject_version: 2, responsibility: { state: 'none' } });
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
it('keeps historical command outcome distinct from fresh takeover ownership on replay', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s),
    admin = await f.other(s),
    input = command();
  const original = await f.successful(await f.command(s, subject, input));
  const takeover = await f.successful(
    await f.command(admin, subject, command({ action: 'takeover', expected_version: 1 })),
  );
  const replay = await f.successful(await f.command(s, subject, input));
  expect(replay.outcome).toEqual(original.outcome);
  expect(replay.current).toEqual(takeover.current);
  expect(replay.current.responsibility).toMatchObject({ owner_user_id: admin.actorId });
  await error(
    await f.command(s, subject, { ...input, action: 'takeover' }),
    409,
    'IDEMPOTENCY_CONFLICT',
  );
});
it('hides a foreign tenant or current-denied subject before state disclosure and replay', async () => {
  const a = await f.seed(),
    b = await f.seed(),
    subject = await f.state.subject(b);
  await error(await f.http.session(a, subject.id), 404, 'RESOURCE_UNAVAILABLE');
  await error(await f.command(a, subject, command()), 404, 'RESOURCE_UNAVAILABLE');
  const own = await f.state.subject(a),
    input = command();
  await f.successful(await f.command(a, own, input));
  await f.access.database.admin.query(
    'DELETE FROM access.user_groups WHERE tenant_id=$1 AND user_id=$2',
    [a.tenantId, a.actorId],
  );
  await error(await f.command(a, own, input), 404, 'RESOURCE_UNAVAILABLE');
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
