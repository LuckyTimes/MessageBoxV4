import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxApiError, MessageBoxDialogListResponse } from '@app/contracts';
import { openTransferHttpFixture, type TransferHttpFixture } from '../fixtures/transfer-http.js';
import { releaseTransfer } from '../fixtures/transfer-race-support.js';
let f: TransferHttpFixture;
beforeAll(async () => {
  f = await openTransferHttpFixture();
});
afterAll(async () => {
  await f.close();
});
async function error(response: Response, status: number, code: string): Promise<void> {
  expect(response.status).toBe(status);
  expect(MessageBoxApiError.parse(await response.json()).error.code).toBe(code);
}
it('reads transfer-state concurrently while a manager holds the same subject for reading', async () => {
  const manager = await f.seed({ actorRole: 'manager' });
  const subject = await f.state.subject(manager);
  await f.state.responsibility(manager, subject);
  const before = await f.own.snapshot(manager);
  const next = f.http.events.filter(({ type }) => type === 'paused').length + 1;
  await f.http.arm({ ...manager, targetId: subject.id }, 'session-read-pause');

  const held = f.current(manager, subject.id);
  try {
    await f.http.marker('paused', next);
    const peer = await f.current(manager, subject.id);
    expect(peer.current.subject_id).toBe(subject.id);
    expect(peer.targets.map(({ id }) => id).sort()).toEqual([...manager.groupIds].sort());
    await f.http.release();
    expect(await held).toEqual(peer);
    expect(await f.own.snapshot(manager)).toEqual(before);
  } finally {
    await releaseTransfer(f, [held]);
  }
});
it.each(['manager', 'supervisor', 'tenant_admin'] as const)(
  'transfers for %s without owning the active responsibility or target membership',
  async (role) => {
    const s = await f.seed({ actorRole: role }),
      subject = await f.state.subject(s);
    const session = await f.state.responsibility(s, subject, { owner: s.targetId });
    const message = await f.state.message(s, subject, {
      sessionId: session,
      historyGroupId: subject.groupId,
    });
    const before = await f.state.messages(s),
      response = await f.transfer(s, subject);
    const result = await f.transferred(response);
    expect(result.status).toBe(role === 'tenant_admin' ? 'transferred' : 'access_revoked');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await f.own.subject(s, subject.id)).toMatchObject({
      version: 1,
      assignment_version: 1,
      current_group_id: s.groupIds[1],
      requires_send_acknowledgement: true,
    });
    expect(await f.state.messages(s)).toEqual(before);
    const after = await f.own.snapshot(s);
    expect(after['responsibilities']).toEqual([
      expect.objectContaining({
        id: session,
        owner_user_id: s.targetId,
        group_id: subject.groupId,
        close_reason: 'transfer',
        ended_by_user_id: s.actorId,
      }),
    ]);
    expect(after['transfer_reply_accounts']).toEqual([
      expect.objectContaining({
        conversation_id: subject.conversationId,
        account_id: subject.accountId,
        assignment_version: 1,
      }),
    ]);
    expect(after['dialog_commands']).toHaveLength(1);
    expect(after['change_intents']).toHaveLength(1);
    f.observations.push({ case: 'T1-' + role, subject: subject.id, message, before, after });
  },
);
it('transfers without an active session and does not manufacture responsibility', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s);
  expect((await f.transferred(await f.transfer(s, subject))).status).toBe('transferred');
  const after = await f.own.snapshot(s);
  expect(after['responsibilities']).toEqual([]);
  expect(after['messages']).toEqual([]);
  expect((await f.current(s, subject.id)).candidates).toEqual([]);
});
it('keeps an authenticated same-target CAS a ledger-only no-op', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s);
  await f.state.responsibility(s, subject);
  const before = await f.own.snapshot(s);
  await f.transferred(await f.transfer(s, subject, { target_group_id: subject.groupId }));
  const after = await f.own.snapshot(s);
  expect(after['subjects']).toEqual(before['subjects']);
  expect(after['responsibilities']).toEqual(before['responsibilities']);
  expect(after['change_intents']).toEqual([]);
  expect(after['transfer_reply_accounts']).toEqual([]);
  expect(after['dialog_commands']).toHaveLength(1);
});
it('replays one committed transfer but conflicts on another payload using the same key', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s),
    key = randomUUID();
  await f.transferred(await f.transfer(s, subject, { idempotency_key: key }));
  const before = await f.own.snapshot(s);
  const replay = await f.transferred(await f.transfer(s, subject, { idempotency_key: key }));
  expect(replay.status).toBe('transferred');
  await error(
    await f.transfer(s, subject, { idempotency_key: key, target_group_id: subject.groupId }),
    409,
    'IDEMPOTENCY_CONFLICT',
  );
  expect(await f.own.snapshot(s)).toEqual(before);
});
it.each([
  ['expected_version', 'VERSION_CONFLICT'],
  ['expected_assignment_version', 'ASSIGNMENT_CONFLICT'],
  ['dialog_generation', 'GENERATION_CONFLICT'],
])('rejects stale %s without a mutation or current-version disclosure', async (field, code) => {
  const s = await f.seed(),
    subject = await f.state.subject(s),
    before = await f.own.snapshot(s);
  await error(await f.transfer(s, subject, { [field]: 42 }), 409, code);
  expect(await f.own.snapshot(s)).toEqual(before);
});
it('rejects foreign subjects and groups without mutation or resource metadata', async () => {
  const a = await f.seed(),
    b = await f.seed(),
    subject = await f.state.subject(a);
  const before = await f.own.snapshot(a);
  await error(await f.transfer(b, subject), 404, 'RESOURCE_UNAVAILABLE');
  await error(
    await f.transfer(a, subject, { target_group_id: b.groupIds[0] }),
    404,
    'RESOURCE_UNAVAILABLE',
  );
  expect(await f.own.snapshot(a)).toEqual(before);
});
it('revokes the former current projection and refuses a hidden replay', async () => {
  const s = await f.seed({ actorRole: 'manager' }),
    subject = await f.state.subject(s),
    key = randomUUID();
  expect((await f.current(s, subject.id)).current.current_group_id).toBe(subject.groupId);
  expect(await f.transferred(await f.transfer(s, subject, { idempotency_key: key }))).toEqual({
    status: 'access_revoked',
  });
  const before = await f.own.snapshot(s);
  await error(await f.get(s, subject.id), 404, 'RESOURCE_UNAVAILABLE');
  await error(await f.transfer(s, subject, { idempotency_key: key }), 404, 'RESOURCE_UNAVAILABLE');
  expect(await f.own.snapshot(s)).toEqual(before);
});
it('denies disabled membership before disclosing targets or creating a command', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s);
  await f.access.database.admin.query(
    'UPDATE identity.memberships SET enabled=false WHERE tenant_id=$1 AND user_id=$2',
    [s.tenantId, s.actorId],
  );
  const before = await f.own.snapshot(s);
  await error(await f.get(s, subject.id), 401, 'SESSION_UNAVAILABLE');
  await error(await f.transfer(s, subject), 401, 'SESSION_UNAVAILABLE');
  expect(await f.own.snapshot(s)).toEqual(before);
});
it('gives the new current group no preview of established old-session history', async () => {
  const s = await f.seed({ targetRole: 'manager' }),
    subject = await f.state.subject(s);
  await f.access.database.admin.query(
    'UPDATE access.user_groups SET group_id=$3 WHERE tenant_id=$1 AND user_id=$2',
    [s.tenantId, s.targetId, s.groupIds[1]],
  );
  const reader = await f.other(s),
    session = await f.state.responsibility(s, subject);
  const message = await f.state.message(s, subject, {
    sessionId: session,
    historyGroupId: subject.groupId,
  });
  await error(await f.get(reader, subject.id), 404, 'RESOURCE_UNAVAILABLE');
  await f.transferred(await f.transfer(s, subject));
  expect((await f.current(reader, subject.id)).current.current_group_id).toBe(s.groupIds[1]);
  const visible = MessageBoxDialogListResponse.parse(await f.json(await f.http.dialogList(reader)));
  expect(visible.items.find((item) => item.id === subject.id)).toMatchObject({
    preview: null,
    unread_count: 0,
  });
  const admin = MessageBoxDialogListResponse.parse(await f.json(await f.http.dialogList(s)));
  expect(admin.items.find((item) => item.id === subject.id)?.preview?.id).toBe(message);
});
it.each([
  [false, null, false],
  [false, 'old', false],
  [false, 'target', false],
  [false, null, true],
  [false, 'old', true],
  [false, 'target', true],
  [true, null, false],
  [true, 'old', false],
  [true, 'target', false],
  [true, null, true],
  [true, 'old', true],
  [true, 'target', true],
] as const)(
  'preserves the accepted NULL history matrix unassigned=%s history=%s session=%s',
  async (unassigned, history, hasSession) => {
    const s = await f.seed(),
      subject = await f.state.subject(s, unassigned);
    const session = hasSession ? await f.state.responsibility(s, subject) : null;
    const group = history === 'old' ? subject.groupId : history === 'target' ? s.groupIds[1] : null;
    const id = await f.state.message(s, subject, { sessionId: session, historyGroupId: group });
    const before = await f.state.messages(s);
    await f.transferred(await f.transfer(s, subject));
    const after = await f.state.messages(s);
    expect(after).toEqual(
      before.map((row) =>
        row['id'] === id && session === null && group === null
          ? { ...row, history_group_id: s.groupIds[1] }
          : row,
      ),
    );
    f.observations.push({ case: 'T1-null-matrix', unassigned, history, hasSession, before, after });
  },
);
it.each([0, 1])(
  'protects actual transfer ledger group reference %s after other references are removed',
  async (index) => {
    const s = await f.seed(),
      subject = await f.state.subject(s);
    await f.transferred(await f.transfer(s, subject));
    await f.access.database.admin.query(
      'UPDATE messaging.subjects SET current_group_id=NULL WHERE tenant_id=$1 AND id=$2',
      [s.tenantId, subject.id],
    );
    await f.access.database.admin.query('DELETE FROM access.account_groups WHERE tenant_id=$1', [
      s.tenantId,
    ]);
    await f.access.database.admin.query('DELETE FROM access.user_groups WHERE tenant_id=$1', [
      s.tenantId,
    ]);
    const before = await f.own.snapshot(s);
    await error(
      await f.http.request(s, {
        method: 'DELETE',
        path: 'groups/' + String(s.groupIds[index]),
        body: { expectedVersion: 1 },
      }),
      409,
      'ASSIGNMENT_CONFLICT',
    );
    expect(await f.own.snapshot(s)).toEqual(before);
    expect(before['dialog_commands']).toMatchObject([
      { result: { fromGroupId: subject.groupId, currentGroupId: s.groupIds[1] } },
    ]);
  },
);
