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
