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
function input(): Readonly<Record<string, unknown>> {
  return {
    action: 'start',
    idempotency_key: randomUUID(),
    expected_version: 0,
    dialog_generation: 7,
  };
}
async function denied(response: Response, status: number, code: string): Promise<void> {
  expect(response.status).toBe(status);
  expect(MessageBoxApiError.parse(await response.json()).error.code).toBe(code);
}
it.each(['session-pending-sql', 'session-ledger-sql'] as const)(
  'rolls back every owning write after actual %s and permits a fresh attempt',
  async (mode) => {
    const s = await f.seed(),
      subject = await f.state.subject(s, true),
      body = { ...input(), group_id: subject.groupId };
    await f.state.message(s, subject);
    const before = await f.state.snapshot(s);
    await f.arm(s, subject.id, mode);
    await denied(await f.command(s, subject, body), 500, 'INTERNAL_ERROR');
    expect(await f.state.snapshot(s)).toEqual(before);
    expect(f.http.events).toContainEqual(
      expect.objectContaining({
        type: 'staged',
        stage: mode === 'session-pending-sql' ? 'actual-pending-updated' : 'actual-ledger-inserted',
      }),
    );
    await f.arm(s, subject.id, 'session-call-guard');
    expect((await f.successful(await f.command(s, subject, body))).current.subject_version).toBe(1);
  },
);
it('consumes original CSRF and rejects a changed actual hash at the final original query with complete rollback', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s),
    body = input(),
    before = await f.state.snapshot(s);
  const count = f.http.events.filter((event) => event.type === 'paused').length + 1;
  await f.arm(s, subject.id, 'session-final-csrf');
  const pending = f.command(s, subject, body);
  try {
    expect(await f.http.marker('paused', count)).toMatchObject({
      stage: 'before-final-original-csrf-query',
    });
    expect(f.http.events).toContainEqual(
      expect.objectContaining({ type: 'consumer', stage: 'actual-original-csrf-consumed' }),
    );
    await f.policy.csrf(s);
    await f.http.release();
    await denied(await pending, 403, 'ACCESS_DENIED');
    expect(await f.state.snapshot(s)).toEqual(before);
    await f.policy.csrf(s, true);
    await f.arm(s, subject.id, 'session-call-guard');
    expect((await f.successful(await f.command(s, subject, body))).current.subject_version).toBe(1);
  } finally {
    await f.http.release();
    await Promise.allSettled([pending]);
  }
});
it('fails specifically in the actual pending call-owner guard for an own physical probe and recovers after its exact DROP', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s),
    body = input(),
    before = await f.state.snapshot(s);
  const name = await f.state.createCallProbe();
  try {
    await f.arm(s, subject.id, 'session-call-guard');
    await denied(await f.command(s, subject, body), 503, 'DEPENDENCY_UNAVAILABLE');
    expect(f.http.events).toContainEqual({
      type: 'staged',
      stage: 'actual-pending-call-catalog',
      count: 1,
    });
    expect(await f.state.snapshot(s)).toEqual(before);
  } finally {
    await f.state.dropCallProbe(name);
  }
  expect((await f.successful(await f.command(s, subject, body))).current.subject_version).toBe(1);
  expect(f.http.events).toContainEqual({
    type: 'staged',
    stage: 'actual-pending-call-catalog',
    count: 0,
  });
});
it.each(['session-lost-response', 'session-unknown-commit'] as const)(
  'replays %s after the genuine server commit without a second responsibility, intent or outcome',
  async (mode) => {
    const s = await f.seed(),
      subject = await f.state.subject(s),
      body = input();
    await f.arm(s, subject.id, mode);
    await denied(await f.command(s, subject, body), 409, 'COMMAND_OUTCOME_UNKNOWN');
    const committed = await f.state.snapshot(s);
    expect(committed['responsibilities']).toHaveLength(1);
    expect(committed['dialog_commands']).toHaveLength(1);
    expect(committed['change_intents']).toHaveLength(1);
    const replay = await f.successful(await f.command(s, subject, body));
    expect(replay).toMatchObject({
      outcome: { subject_id: subject.id, version: 1 },
      current: { subject_version: 1 },
    });
    expect(await f.state.snapshot(s)).toEqual(committed);
    expect(f.http.events).toContainEqual(
      expect.objectContaining({
        type: 'staged',
        stage:
          mode === 'session-lost-response'
            ? 'known-committed-response-lost'
            : 'server-commit-client-ack-lost',
      }),
    );
  },
);
it('enforces the actual one-active PostgreSQL constraint independently of command serialization', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s);
  await f.successful(await f.command(s, subject, input()));
  const before = await f.state.snapshot(s);
  await expect(f.state.responsibility(s, subject, { owner: s.targetId })).rejects.toMatchObject({
    code: '23505',
  });
  expect(await f.state.snapshot(s)).toEqual(before);
});
it('rejects a real archived subject before changing current state or the command ledger', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s);
  await f.access.database.admin.query(
    'UPDATE messaging.subjects SET archived_at=now() WHERE tenant_id=$1 AND id=$2',
    [s.tenantId, subject.id],
  );
  const before = await f.state.snapshot(s);
  await denied(await f.command(s, subject, input()), 409, 'DIALOG_ARCHIVED');
  expect(await f.state.snapshot(s)).toEqual(before);
});
