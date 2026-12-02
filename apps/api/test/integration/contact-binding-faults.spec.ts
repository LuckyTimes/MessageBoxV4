import { afterAll, beforeAll, expect, it } from 'vitest';
import { openBindingHttpFixture, type BindingHttpFixture } from '../fixtures/binding-http.js';
import type { PolicyMode } from '../fixtures/user-group-policy-http.js';
let f: BindingHttpFixture;
beforeAll(async () => {
  f = await openBindingHttpFixture();
});
afterAll(async () => {
  await f.close();
});
function staged(stage: string): void {
  expect(f.http.events).toContainEqual(expect.objectContaining({ type: 'staged', stage }));
}
it.each([
  ['session-binding-contact', 'actual-037-contact-insert'],
  ['session-binding-messages', 'actual-037-message-move'],
  ['session-binding-ledger', 'actual-037-ledger-insert'],
  ['session-binding-intent', 'actual-037-intent-insert'],
] satisfies readonly (readonly [PolicyMode, string])[])(
  'rolls back all binding effects after native SQL at %s',
  async (mode, stage) => {
    const s = await f.seed(),
      source = await f.seedState.subject(s);
    await f.seedState.message(s, source, { attachment: true });
    const before = await f.state.snapshot(s.tenantId);
    await f.http.arm({ ...s, targetId: source.id }, mode);
    await f.error(await f.post(s, source, f.payload(source, null)), 500, 'INTERNAL_ERROR');
    staged(stage);
    expect(await f.state.snapshot(s.tenantId)).toEqual(before);
  },
);
it('commits business effects after actual Audit INSERT fails inside its original savepoint', async () => {
  const s = await f.seed(),
    source = await f.seedState.subject(s);
  const target = await f.seedState.subject(s, { kind: 'contact' });
  await f.seedState.message(s, source, { attachment: true });
  await f.http.arm({ ...s, targetId: source.id }, 'session-binding-audit');
  await f.bound(await f.post(s, source, f.payload(source, target)));
  staged('actual-037-audit-insert');
  staged('actual-037-audit-failed_safe');
  expect(await f.state.rows(s.tenantId, 'audit.events')).toHaveLength(0);
  expect(await f.state.rows(s.tenantId, 'messaging.dialog_commands')).toHaveLength(1);
  expect(await f.state.rows(s.tenantId, 'messaging.change_intents')).toHaveLength(2);
  expect(await f.state.rows(s.tenantId, 'messaging.contacts')).toHaveLength(1);
});
async function committed(mode: PolicyMode): Promise<void> {
  const s = await f.seed(),
    source = await f.seedState.subject(s);
  await f.seedState.message(s, source, { attachment: true });
  const payload = f.payload(source, null);
  await f.http.arm({ ...s, targetId: source.id }, mode);
  await f.error(await f.post(s, source, payload), 409, 'COMMAND_OUTCOME_UNKNOWN');
  const before = await f.state.snapshot(s.tenantId);
  expect(await f.state.rows(s.tenantId, 'messaging.dialog_commands')).toHaveLength(1);
  expect(await f.state.rows(s.tenantId, 'messaging.contacts')).toHaveLength(1);
  expect(await f.state.rows(s.tenantId, 'messaging.change_intents')).toHaveLength(2);
  await f.bound(await f.post(s, source, payload));
  expect(await f.state.snapshot(s.tenantId)).toEqual(before);
  staged(
    mode === 'session-unknown-commit'
      ? 'server-commit-client-ack-lost'
      : 'known-committed-037-synthetic-response-failure',
  );
}
it('recovers actual native COMMIT acknowledgement loss without another effect', async () => {
  await committed('session-unknown-commit');
});
it('recovers distinct known-committed synthetic application response failure', async () => {
  await committed('session-lost-response');
});
it('rechecks original final CSRF after staging and rolls the entire binding back', async () => {
  const s = await f.seed(),
    source = await f.seedState.subject(s);
  await f.seedState.message(s, source, { attachment: true });
  const before = await f.state.snapshot(s.tenantId);
  const next = f.http.events.filter((event) => event.type === 'paused').length + 1;
  await f.http.arm({ ...s, targetId: source.id }, 'session-final-csrf');
  const pending = f.post(s, source, f.payload(source, null));
  try {
    expect(await f.http.marker('paused', next)).toMatchObject({
      stage: 'before-final-original-csrf-query',
    });
    await f.policy.csrf(s);
    await f.http.release();
    await f.error(await pending, 403, 'ACCESS_DENIED');
    expect(await f.state.snapshot(s.tenantId)).toEqual(before);
  } finally {
    await f.policy.csrf(s, true);
    await f.http.release();
    await Promise.allSettled([pending]);
  }
});
