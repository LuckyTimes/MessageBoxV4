import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxApiError } from '@app/contracts';
import { openTransferHttpFixture, type TransferHttpFixture } from '../fixtures/transfer-http.js';
import type { PolicyMode } from '../fixtures/user-group-policy-http.js';
let f: TransferHttpFixture;
beforeAll(async () => {
  f = await openTransferHttpFixture();
});
afterAll(async () => {
  await f.close();
});
async function rejected(response: Response, status: number, code: string): Promise<void> {
  expect(response.status).toBe(status);
  expect(MessageBoxApiError.parse(await response.json()).error.code).toBe(code);
}
function staged(stage: string): void {
  expect(f.http.events).toContainEqual(expect.objectContaining({ type: 'staged', stage }));
}
it.each(['session-close-sql', 'session-ledger-sql'] as const)(
  'rolls back the complete transfer after actual %s',
  async (mode) => {
    const s = await f.seed(),
      subject = await f.state.subject(s);
    await f.state.responsibility(s, subject);
    await f.state.message(s, subject);
    const before = await f.own.snapshot(s);
    await f.http.arm({ ...s, targetId: subject.id }, mode);
    await rejected(await f.transfer(s, subject), 500, 'INTERNAL_ERROR');
    expect(await f.own.snapshot(s)).toEqual(before);
    staged(
      mode === 'session-close-sql'
        ? 'actual-previous-session-closed-before-new-insert'
        : 'actual-ledger-inserted',
    );
  },
);
it('rolls back an actual saved consent and ledger on native SQL failure', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s);
  await f.transferred(await f.transfer(s, subject));
  const session = await f.start(s, subject, 1, 1),
    before = await f.own.snapshot(s);
  await f.http.arm({ ...s, targetId: subject.id }, 'session-ledger-sql');
  await rejected(await f.ack(s, subject, session), 500, 'INTERNAL_ERROR');
  expect(await f.own.snapshot(s)).toEqual(before);
  staged('actual-ledger-inserted');
});
async function csrfCase(kind: 'transfer' | 'access-revoked' | 'consent'): Promise<void> {
  const s = await f.seed({ actorRole: kind === 'access-revoked' ? 'manager' : 'tenant_admin' });
  const subject = await f.state.subject(s);
  let session = '';
  if (kind === 'consent') {
    await f.transferred(await f.transfer(s, subject));
    session = await f.start(s, subject, 1, 1);
  }
  const before = await f.own.snapshot(s);
  const next = f.http.events.filter((event) => event.type === 'paused').length + 1;
  await f.http.arm({ ...s, targetId: subject.id }, 'session-final-csrf');
  const pending = kind === 'consent' ? f.ack(s, subject, session) : f.transfer(s, subject);
  try {
    expect(await f.http.marker('paused', next)).toMatchObject({
      stage: 'before-final-original-csrf-query',
    });
    expect(f.http.events).toContainEqual(
      expect.objectContaining({ type: 'consumer', stage: 'actual-original-csrf-consumed' }),
    );
    await f.policy.csrf(s);
    await f.http.release();
    await rejected(await pending, 403, 'ACCESS_DENIED');
    expect(await f.own.snapshot(s)).toEqual(before);
  } finally {
    await f.policy.csrf(s, true);
    await f.http.release();
    await Promise.allSettled([pending]);
  }
}
it.each(['transfer', 'access-revoked', 'consent'] as const)(
  'checks the original final CSRF after staged %s and rolls back',
  csrfCase,
);
async function committedCase(mode: PolicyMode): Promise<void> {
  const s = await f.seed(),
    subject = await f.state.subject(s),
    key = randomUUID();
  await f.state.responsibility(s, subject);
  await f.http.arm({ ...s, targetId: subject.id }, mode);
  await rejected(
    await f.transfer(s, subject, { idempotency_key: key }),
    409,
    'COMMAND_OUTCOME_UNKNOWN',
  );
  const committed = await f.own.snapshot(s);
  expect(committed['dialog_commands']).toHaveLength(1);
  expect(committed['change_intents']).toHaveLength(1);
  expect(committed['transfer_reply_accounts']).toHaveLength(1);
  expect(await f.own.subject(s, subject.id)).toMatchObject({ version: 1, assignment_version: 1 });
  const replay = await f.transferred(await f.transfer(s, subject, { idempotency_key: key }));
  expect(replay).toMatchObject({
    status: 'transferred',
    outcome: { subject_id: subject.id, version: 1 },
  });
  expect(await f.own.snapshot(s)).toEqual(committed);
  staged(
    mode === 'session-unknown-commit'
      ? 'server-commit-client-ack-lost'
      : 'known-committed-036-synthetic-response-failure',
  );
}
it('recovers the genuine runner unknown outcome after actual COMMIT acknowledgement loss', async () => {
  await committedCase('session-unknown-commit');
});
it('recovers a distinct synthetic application response failure after known commit', async () => {
  await committedCase('session-lost-response');
});
