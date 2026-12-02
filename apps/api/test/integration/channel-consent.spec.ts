import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxApiError, MessageBoxUserGroupPolicyResponse } from '@app/contracts';
import { openTransferHttpFixture, type TransferHttpFixture } from '../fixtures/transfer-http.js';
import type { PolicyScenario } from '../fixtures/user-group-policy.js';
import type { SessionSubject } from '../fixtures/session-state.js';
let f: TransferHttpFixture;
beforeAll(async () => {
  f = await openTransferHttpFixture();
});
afterAll(async () => {
  await f.close();
});
async function prepared() {
  const s = await f.seed(),
    subject = await f.state.subject(s);
  await f.transferred(await f.transfer(s, subject));
  const session = await f.start(s, subject, 1, 1);
  return { s, subject, session };
}
function selection(
  subject: SessionSubject,
  session: string,
  ref: Readonly<{ consent_id: string; consent_version: number }> | null = null,
) {
  return {
    subjectId: subject.id,
    expectedAssignmentVersion: 1,
    expectedGeneration: 7,
    expectedSessionId: session,
    conversationId: subject.conversationId,
    accountId: subject.accountId,
    ...(ref === null ? {} : { consentId: ref.consent_id, consentVersion: ref.consent_version }),
  };
}
async function policy(s: PolicyScenario, mode: 'inherit' | 'selected'): Promise<void> {
  const actor = { ...s, targetId: s.actorId };
  const current = MessageBoxUserGroupPolicyResponse.parse(await f.json(await f.http.get(actor)));
  await f.json(
    await f.http.put(actor, 'send-policy', {
      expectedIdentityConfigVersion: current.identityConfigVersion,
      expectedAccessConfigVersion: current.accessConfigVersion,
      policy: mode === 'inherit' ? { mode } : { mode, accountIds: [] },
    }),
  );
}
async function rejected(response: Response, status: number, code: string): Promise<void> {
  expect(response.status).toBe(status);
  expect(MessageBoxApiError.parse(await response.json()).error.code).toBe(code);
}
it('requires an exact acknowledgement after transfer and reaches real Connections under T20', async () => {
  const { s, subject, session } = await prepared();
  const missing = await f.http.channelConsent(s, { selection: selection(subject, session) });
  expect(missing).toMatchObject({
    status: 'rejected',
    errorCode: 'CHANNEL_CHOICE_REQUIRED',
    ranks: [10, 20, 30],
  });
  const reference = await f.acknowledged(await f.ack(s, subject, session));
  const before = await f.own.snapshot(s);
  expect(
    await f.http.channelConsent(s, { selection: selection(subject, session, reference) }),
  ).toMatchObject({ status: 'found', ranks: [10, 20, 30] });
  expect((await f.current(s, subject.id)).requires_ack).toBe(true);
  expect(await f.own.snapshot(s)).toEqual(before);
});
it('does not require acknowledgement for an untransferred subject but still requires current ownership', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s),
    session = await f.start(s, subject);
  const input = { ...selection(subject, session), expectedAssignmentVersion: 0 };
  expect((await f.current(s, subject.id)).requires_ack).toBe(false);
  expect(await f.http.channelConsent(s, { selection: input })).toMatchObject({ status: 'found' });
  expect(await f.http.channelConsent(await f.other(s), { selection: input })).toMatchObject({
    status: 'rejected',
    errorCode: 'OWNERSHIP_CHANGED',
  });
});
it('confirms only an actual own active session and actual subject conversation/account linkage', async () => {
  const { s, subject, session } = await prepared(),
    other = await f.state.subject(s);
  const before = await f.own.snapshot(s);
  await rejected(await f.ack(s, subject, randomUUID()), 409, 'OWNERSHIP_CHANGED');
  await rejected(
    await f.ack(s, subject, session, { conversation_id: other.conversationId }),
    404,
    'RESOURCE_UNAVAILABLE',
  );
  await rejected(
    await f.ack(s, subject, session, { account_id: s.accountIds[1] }),
    404,
    'RESOURCE_UNAVAILABLE',
  );
  expect(await f.own.snapshot(s)).toEqual(before);
});
it('replays only the current consent key and conflicts on cross-operation key reuse', async () => {
  const { s, subject, session } = await prepared(),
    key = randomUUID();
  const first = await f.acknowledged(await f.ack(s, subject, session, { idempotency_key: key }));
  const before = await f.own.snapshot(s);
  expect(await f.acknowledged(await f.ack(s, subject, session, { idempotency_key: key }))).toEqual(
    first,
  );
  await rejected(
    await f.transfer(s, subject, {
      idempotency_key: key,
      expected_version: 2,
      expected_assignment_version: 1,
    }),
    409,
    'IDEMPOTENCY_CONFLICT',
  );
  expect(await f.own.snapshot(s)).toEqual(before);
});
it('never revives queued A after account choices A to B to A and refuses the superseded key', async () => {
  const { s, subject, session } = await prepared(),
    oldKey = randomUUID();
  const a = await f.acknowledged(await f.ack(s, subject, session, { idempotency_key: oldKey }));
  const account = s.accountIds[1];
  if (!account) throw new Error('Missing actual second account');
  const other = await f.own.route(s, subject, account);
  const b = await f.acknowledged(await f.ack(s, other, session));
  const current = await f.acknowledged(await f.ack(s, subject, session));
  expect([a.consent_version, b.consent_version, current.consent_version]).toEqual([1, 2, 3]);
  expect(current.consent_id).not.toBe(a.consent_id);
  expect(
    await f.http.channelConsent(s, { selection: selection(subject, session, a) }),
  ).toMatchObject({ status: 'rejected', errorCode: 'CHANNEL_CHOICE_REQUIRED' });
  expect(await f.http.channelConsent(s, { selection: selection(other, session, b) })).toMatchObject(
    { status: 'rejected', errorCode: 'CHANNEL_CHOICE_REQUIRED' },
  );
  expect(
    await f.http.channelConsent(s, { selection: selection(subject, session, current) }),
  ).toMatchObject({ status: 'found' });
  const before = await f.own.snapshot(s);
  await rejected(
    await f.ack(s, subject, session, { idempotency_key: oldKey }),
    409,
    'CONSENT_SUPERSEDED',
  );
  expect(await f.own.snapshot(s)).toEqual(before);
});
it('invalidates an old acknowledgement across actual Access revoke and regrant without changing the assignment or session', async () => {
  const { s, subject, session } = await prepared();
  const old = await f.acknowledged(await f.ack(s, subject, session));
  const before = await f.own.subject(s, subject.id);
  await policy(s, 'selected');
  expect(
    await f.http.channelConsent(s, { selection: selection(subject, session, old) }),
  ).toMatchObject({ status: 'rejected', errorCode: 'RESOURCE_UNAVAILABLE' });
  await policy(s, 'inherit');
  expect(
    await f.http.channelConsent(s, { selection: selection(subject, session, old) }),
  ).toMatchObject({ status: 'rejected', errorCode: 'CONSENT_SUPERSEDED' });
  expect(await f.own.subject(s, subject.id)).toEqual(before);
  expect((await f.current(s, subject.id)).current.responsibility).toMatchObject({
    state: 'active',
    session_id: session,
  });
  const fresh = await f.acknowledged(await f.ack(s, subject, session));
  expect(
    await f.http.channelConsent(s, { selection: selection(subject, session, fresh) }),
  ).toMatchObject({ status: 'found' });
});
it('rejects old consent after another transfer even when the selected account is unchanged', async () => {
  const { s, subject, session } = await prepared();
  const old = await f.acknowledged(await f.ack(s, subject, session));
  await f.transferred(
    await f.transfer(s, subject, {
      expected_version: 2,
      expected_assignment_version: 1,
      target_group_id: subject.groupId,
    }),
  );
  const nextSession = await f.start(s, subject, 3, 2);
  expect(
    await f.http.channelConsent(s, { selection: selection(subject, session, old) }),
  ).toMatchObject({ status: 'rejected', errorCode: 'OWNERSHIP_CHANGED' });
  const fresh = await f.acknowledged(
    await f.ack(s, subject, nextSession, { expected_assignment_version: 2 }),
  );
  expect(
    await f.http.channelConsent(s, {
      selection: { ...selection(subject, nextSession, fresh), expectedAssignmentVersion: 2 },
    }),
  ).toMatchObject({ status: 'found' });
});
it.each([
  ['missing-account-lock', 'DEPENDENCY_UNAVAILABLE'],
  ['missing-subject-lock', 'DEPENDENCY_UNAVAILABLE'],
  ['closed-scope', 'DEPENDENCY_UNAVAILABLE'],
  ['copied-context', 'ACCESS_DENIED'],
  ['copied-scope', 'DEPENDENCY_UNAVAILABLE'],
] as const)('rejects %s through the real consumer boundary', async (mode, code) => {
  const { s, subject, session } = await prepared(),
    ref = await f.acknowledged(await f.ack(s, subject, session));
  const before = await f.own.snapshot(s);
  expect(
    await f.http.channelConsent(s, { selection: selection(subject, session, ref), mode }),
  ).toMatchObject({ status: 'rejected', errorCode: code });
  expect(await f.own.snapshot(s)).toEqual(before);
});
it('captures the consumer selection and reference before the first await', async () => {
  const { s, subject, session } = await prepared(),
    ref = await f.acknowledged(await f.ack(s, subject, session));
  expect(
    await f.http.channelConsent(s, {
      selection: selection(subject, session, ref),
      mode: 'mutated-input',
    }),
  ).toMatchObject({ status: 'found' });
});
it('allows the original subject/account exception without account administration and keeps selected-empty denied', async () => {
  const s = await f.seed({ actorRole: 'manager' }),
    subject = await f.state.subject(s);
  await f.transferred(await f.transfer(s, subject));
  const admin = await f.other(s);
  const current = MessageBoxUserGroupPolicyResponse.parse(await f.json(await f.http.get(admin)));
  await f.json(
    await f.http.put(admin, 'groups', {
      expectedIdentityConfigVersion: current.identityConfigVersion,
      expectedAccessConfigVersion: current.accessConfigVersion,
      groupIds: [s.groupIds[1]],
    }),
  );
  const session = await f.start(s, subject, 1, 1);
  const reference = await f.acknowledged(await f.ack(s, subject, session));
  expect((await f.current(s, subject.id)).candidates).toContainEqual({
    conversation_id: subject.conversationId,
    account_id: subject.accountId,
    is_original: true,
  });
  expect(
    await f.http.channelConsent(s, { selection: selection(subject, session, reference) }),
  ).toMatchObject({ status: 'found' });
  expect((await f.http.accountGroups(s, subject.accountId, { method: 'GET' })).status).toBe(403);
  const next = MessageBoxUserGroupPolicyResponse.parse(await f.json(await f.http.get(admin)));
  await f.json(
    await f.http.put(admin, 'send-policy', {
      expectedIdentityConfigVersion: next.identityConfigVersion,
      expectedAccessConfigVersion: next.accessConfigVersion,
      policy: { mode: 'selected', accountIds: [] },
    }),
  );
  expect(
    await f.http.channelConsent(s, { selection: selection(subject, session, reference) }),
  ).toMatchObject({ status: 'rejected', errorCode: 'RESOURCE_UNAVAILABLE' });
});
it('rejects another tenant acknowledgement reference and subject without mutation', async () => {
  const { s, subject, session } = await prepared(),
    other = await f.seed();
  const reference = await f.acknowledged(await f.ack(s, subject, session)),
    before = await f.own.snapshot(s);
  await rejected(await f.ack(other, subject, session), 404, 'RESOURCE_UNAVAILABLE');
  expect(
    await f.http.channelConsent(other, { selection: selection(subject, session, reference) }),
  ).toMatchObject({ status: 'rejected', errorCode: 'RESOURCE_UNAVAILABLE' });
  expect(await f.own.snapshot(s)).toEqual(before);
});
