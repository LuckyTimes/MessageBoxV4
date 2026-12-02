import { afterAll, beforeAll, expect, it } from 'vitest';
import { openSessionHttpFixture, type SessionHttpFixture } from '../fixtures/session-http.js';
import { sessionCommand, sessionError } from '../fixtures/session-race-support.js';
let f: SessionHttpFixture;
beforeAll(async () => {
  f = await openSessionHttpFixture();
});
afterAll(async () => {
  await f.close();
});
it('rolls back an actual old-session close before the new INSERT and safely retries the original key', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s),
    hidden = s.groupIds[1];
  if (!hidden) throw new Error('Missing historical group');
  const old = await f.state.responsibility(s, subject, { owner: s.targetId, group: hidden });
  await f.state.message(s, subject, { sessionId: old, historyGroupId: hidden });
  const before = await f.state.snapshot(s),
    body = sessionCommand({ action: 'takeover' });
  await f.arm(s, subject.id, 'session-close-sql');
  await sessionError(await f.command(s, subject, body), 500, 'INTERNAL_ERROR');
  expect(f.http.events).toContainEqual({
    type: 'staged',
    stage: 'actual-previous-session-closed-before-new-insert',
    count: 1,
  });
  expect(await f.state.snapshot(s)).toEqual(before);
  await f.arm(s, subject.id, 'session-call-guard');
  expect(
    (await f.successful(await f.command(s, subject, body))).current.responsibility,
  ).toMatchObject({ owner_user_id: s.actorId, group_id: subject.groupId });
  const after = await f.state.snapshot(s);
  expect(after['responsibilities']).toHaveLength(2);
  expect(after['dialog_commands']).toHaveLength(1);
  expect(after['change_intents']).toHaveLength(1);
  expect(after['messages']).toEqual(before['messages']);
});
