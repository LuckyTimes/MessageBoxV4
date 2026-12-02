import { randomUUID } from 'node:crypto';
import { beforeAll, afterAll, expect, it } from 'vitest';
import { MessageBoxDialogListResponse, MessageBoxChannelConsentResponse } from '@app/contracts';
import type { ChannelSelection } from '#modules/messaging';
import type { PolicyScenario } from '../fixtures/user-group-policy.js';
import { openBindingHttpFixture, type BindingHttpFixture } from '../fixtures/binding-http.js';
let f: BindingHttpFixture;
beforeAll(async () => {
  f = await openBindingHttpFixture();
});
afterAll(async () => {
  await f.close();
});
it.each(['compatible', 'target-active', 'different-group', 'contact-source'] as const)(
  'preserves active responsibility semantics for %s',
  async (mode) => {
    const s = await f.seed(),
      source = await f.seedState.subject(s, {
        kind: mode === 'contact-source' ? 'contact' : 'conversation',
      });
    const target = await f.seedState.subject(s, {
      kind: 'contact',
      groupId: mode === 'different-group' ? s.groupIds[1] : source.groupId,
    });
    const session = await f.seedState.responsibility(s, source);
    const other =
      mode === 'target-active'
        ? await f.seedState.responsibility(s, target, { owner: s.targetId })
        : null;
    const before = (await f.state.rows(s.tenantId, 'messaging.responsibilities')).find(
      (row) => row['id'] === session,
    );
    if (before === undefined) throw new Error('Missing actual source responsibility');
    await f.bound(await f.post(s, source, f.payload(source, target)));
    const after = await f.state.rows(s.tenantId, 'messaging.responsibilities'),
      current = after.find((row) => row['id'] === session);
    if (mode === 'compatible') expect(current).toEqual({ ...before, subject_id: target.id });
    else if (mode === 'contact-source') expect(current).toEqual(before);
    else expectClosedSession(before, current, s.actorId);
    expect(
      after.filter((row) => row['subject_id'] === target.id && row['ended_at'] === null),
    ).toHaveLength(mode === 'compatible' || other !== null ? 1 : 0);
  },
);
it('moves canonical message/media membership but leaves closed session and authored history byte-for-byte', async () => {
  const s = await f.seed(),
    source = await f.seedState.subject(s),
    target = await f.seedState.subject(s, { kind: 'contact', groupId: s.groupIds[1] });
  const session = await f.seedState.responsibility(s, source, { ended: true });
  const message = await f.seedState.message(s, source, {
    sessionId: session,
    groupId: source.groupId,
    attachment: true,
  });
  const messages = await f.state.rows(s.tenantId, 'messaging.messages'),
    media = await f.state.rows(s.tenantId, 'media.attachments'),
    sessions = await f.state.rows(s.tenantId, 'messaging.responsibilities');
  await f.bound(await f.post(s, source, f.payload(source, target)));
  expect(await f.state.rows(s.tenantId, 'messaging.messages')).toEqual(
    messages.map((row) => (row['id'] === message.id ? { ...row, subject_id: target.id } : row)),
  );
  expect(await f.state.rows(s.tenantId, 'media.attachments')).toEqual(
    media.map((row) => ({ ...row, subject_id: target.id, dialog_generation: 8 })),
  );
  expect(await f.state.rows(s.tenantId, 'messaging.responsibilities')).toEqual(sessions);
});
it.each([
  [true, false, false],
  [true, false, true],
  [true, true, false],
  [true, true, true],
  [false, false, false],
  [false, false, true],
  [false, true, false],
  [false, true, true],
] as const)(
  'preserves bind-specific NULL history unassigned=%s session=%s established=%s',
  async (unassigned, hasSession, established) => {
    const s = await f.seed(),
      source = await f.seedState.subject(s, { groupId: unassigned ? null : s.groupIds[0] }),
      target = await f.seedState.subject(s, { kind: 'contact', groupId: s.groupIds[1] });
    const session = hasSession
      ? await f.seedState.responsibility(s, source, { ended: true, group: s.groupIds[0] })
      : null;
    const group = established ? (s.groupIds[0] ?? null) : null;
    const message = await f.seedState.message(s, source, { sessionId: session, groupId: group });
    const before = await f.state.rows(s.tenantId, 'messaging.messages');
    await f.bound(await f.post(s, source, f.payload(source, target)));
    expect(await f.state.rows(s.tenantId, 'messaging.messages')).toEqual(
      before.map((row) =>
        row['id'] === message.id
          ? {
              ...row,
              subject_id: target.id,
              history_group_id:
                unassigned && session === null && group === null ? target.groupId : group,
            }
          : row,
      ),
    );
  },
);
it('keeps old group session history hidden through the new shared contact preview', async () => {
  const s = await f.seed({ targetRole: 'manager' }),
    source = await f.seedState.subject(s),
    target = await f.seedState.subject(s, { kind: 'contact', groupId: s.groupIds[1] });
  await f.access.database.admin.query(
    'UPDATE access.user_groups SET group_id=$3 WHERE tenant_id=$1 AND user_id=$2',
    [s.tenantId, s.targetId, s.groupIds[1]],
  );
  const reader = await f.other(s),
    session = await f.seedState.responsibility(s, source, { ended: true });
  await f.seedState.message(s, source, { sessionId: session, groupId: source.groupId });
  await f.bound(await f.post(s, source, f.payload(source, target)));
  const response = await f.http.dialogList(reader);
  expect(response.status).toBe(200);
  const visible = MessageBoxDialogListResponse.parse(await response.json());
  expect(visible.items.find((row) => row.id === target.id)).toMatchObject({
    preview: null,
    unread_count: 0,
  });
});
it('preserves actual attachment IDs across moved and remaining routes while fencing both generations', async () => {
  const s = await f.seed(),
    source = await f.seedState.subject(s, { kind: 'contact' }),
    target = await f.seedState.subject(s, { kind: 'contact' }),
    other = await f.seedState.subject(s);
  await f.access.database.admin.query(
    'UPDATE messaging.conversations SET subject_id=$3 WHERE tenant_id=$1 AND id=$2',
    [s.tenantId, other.conversationId, source.id],
  );
  await f.seedState.message(s, source, { groupId: source.groupId, attachment: true });
  await f.seedState.message(
    s,
    { ...source, conversationId: other.conversationId },
    { groupId: source.groupId, attachment: true },
  );
  await f.seedState.message(s, target, { groupId: target.groupId, attachment: true });
  const before = await f.state.rows(s.tenantId, 'media.attachments'),
    messages = await f.state.rows(s.tenantId, 'messaging.messages');
  await f.bound(await f.post(s, source, f.payload(source, target)));
  expect(await f.state.rows(s.tenantId, 'media.attachments')).toEqual(
    before.map((row) => ({
      ...row,
      subject_id: row['conversation_id'] === source.conversationId ? target.id : row['subject_id'],
      dialog_generation: 8,
    })),
  );
  expect(await f.state.rows(s.tenantId, 'messaging.messages')).toEqual(
    messages.map((row) =>
      row['conversation_id'] === source.conversationId ? { ...row, subject_id: target.id } : row,
    ),
  );
});
it('snapshots all real target routes and requires a fresh acknowledgement for the moved session', async () => {
  const s = await f.seed(),
    source = await f.seedState.subject(s),
    target = await f.seedState.subject(s, { kind: 'contact', accountId: s.accountIds[1] });
  const session = await f.seedState.responsibility(s, source);
  await f.bound(await f.post(s, source, f.payload(source, target)));
  const snapshots = await f.state.rows(s.tenantId, 'messaging.transfer_reply_accounts');
  expect(snapshots.filter((row) => row['subject_id'] === target.id)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        conversation_id: source.conversationId,
        account_id: source.accountId,
        assignment_version: 1,
      }),
      expect.objectContaining({
        conversation_id: target.conversationId,
        account_id: target.accountId,
        assignment_version: 1,
      }),
    ]),
  );
  const selection = {
    subjectId: target.id,
    expectedAssignmentVersion: 1,
    expectedGeneration: 8,
    expectedSessionId: session,
    conversationId: source.conversationId,
    accountId: source.accountId,
  };
  await confirmBindingChannel(s, selection);
  expect(
    await f.http.channelConsent(s, {
      selection: {
        ...selection,
        subjectId: source.id,
        expectedAssignmentVersion: 0,
        expectedGeneration: 7,
      },
    }),
  ).toMatchObject({ type: 'channel_consent', status: 'rejected' });
});

async function confirmBindingChannel(
  s: PolicyScenario,
  selection: ChannelSelection,
): Promise<void> {
  expect(await f.http.channelConsent(s, { selection })).toMatchObject({
    type: 'channel_consent',
    status: 'rejected',
    errorCode: 'CHANNEL_CHOICE_REQUIRED',
  });
  const response = await f.http.request(s, {
    method: 'POST',
    path: 'subjects/' + selection.subjectId + '/channel-consents',
    body: {
      idempotency_key: randomUUID(),
      expected_assignment_version: 1,
      dialog_generation: 8,
      session_id: selection.expectedSessionId,
      conversation_id: selection.conversationId,
      account_id: selection.accountId,
    },
  });
  expect(response.status).toBe(200);
  const consent = MessageBoxChannelConsentResponse.parse(await response.json());
  expect(
    await f.http.channelConsent(s, {
      selection: {
        ...selection,
        consentId: consent.consent_id,
        consentVersion: consent.consent_version,
      },
    }),
  ).toMatchObject({ type: 'channel_consent', status: 'found' });
}

function expectClosedSession(
  before: Readonly<Record<string, unknown>>,
  current: Readonly<Record<string, unknown>> | undefined,
  actorId: string,
): void {
  const mutableFields = ['ended_at', 'ended_by_user_id', 'close_reason', 'updated_at'];
  const preserved = Object.fromEntries(
    Object.entries(before).filter(([key]) => !mutableFields.includes(key)),
  );
  expect(current).toMatchObject({
    ...preserved,
    ended_by_user_id: actorId,
    close_reason: 'binding',
  });
  expect(typeof current?.['ended_at']).toBe('string');
  expect(current?.['updated_at']).toBe(current?.['ended_at']);
}
