import { beforeAll, afterAll, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import {
  MessageBoxApiError,
  MessageBoxDeliveryResponse,
  MessageBoxHistoryMessage,
  MessageBoxHistoryResponse,
  MessageBoxOutgoingCommandResponse,
} from '@app/contracts';
import { WorkerFixture, type WorkerJob } from '../fixtures/outbound-worker-fixture.js';
let fixture: WorkerFixture;
beforeAll(async () => {
  fixture = await WorkerFixture.open();
}, 30000);
afterAll(async () => {
  await fixture.close();
});
it('HTTP-001 exact current-authorized replay after actual dispatch returns one current intent; changed body conflicts', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  expect((await fixture.execute(job)).ok).toBe(true);
  const replay = await fixture.outgoing.send(fixture.outgoing.principals.sender, job.command);
  expect(replay.status).toBe(202);
  expect(MessageBoxOutgoingCommandResponse.parse(await replay.json()).status).toBe('accepted');
  const changed = await fixture.outgoing.send(fixture.outgoing.principals.sender, {
    ...job.command,
    text: 'changed',
  });
  expect(changed.status).toBe(409);
  expect(fixture.transport.sends.length - sends).toBe(1);
});
it('HTTP-002 unknown wire status never advertises retry and the genuine retry route refuses blind resend', async () => {
  const job = await fixture.job();
  fixture.transport.mode = 'unknown';
  const sends = fixture.transport.sends.length;
  expect((await fixture.execute(job)).ok).toBe(true);
  const response = await fixture.outgoing.client.get(
    fixture.outgoing.principals.sender,
    'messages/' + job.seed.messageId + '/delivery',
  );
  expect(response.status).toBe(200);
  const dto = MessageBoxDeliveryResponse.parse(await response.json());
  expect(dto.status).toBe('unknown');
  expect(dto.retryable).toBe(false);
  expect(dto.retry_eligible).toBe(false);
  const command = {
    subject_id: job.command.subject_id,
    account_id: job.command.account_id,
    conversation_id: job.command.conversation_id,
    session_id: job.command.session_id,
    expected_version: job.command.expected_version,
    expected_assignment_version: job.command.expected_assignment_version,
    dialog_generation: job.command.dialog_generation,
  };
  const retry = await fixture.outgoing.client.post(
    fixture.outgoing.principals.sender,
    'messages/' + job.seed.messageId + '/retry',
    { ...command, expected_attempt_id: job.seed.attemptId, idempotency_key: randomUUID() },
  );
  expect(retry.status).toBe(409);
  expect(fixture.transport.sends.length - sends).toBe(1);
  fixture.transport.mode = 'accepted';
}, 20000);
it.each(['admin', 'operator'] as const)(
  'HTTP-003 genuine %s outgoing origin uses background purpose and its own responsibility',
  async (role) => {
    const job = await fixture.job(fixture.outgoing.principals[role]);
    const before = await fixture.snapshot(job);
    expect((await fixture.execute(job)).ok).toBe(true);
    const after = await fixture.snapshot(job);
    expect(after.author).toEqual(before.author);
    expect(after.session).toBe(before.session);
    expect(after.status).toBe('accepted');
  },
);

it.each(['operator', 'foreign'] as const)(
  'HTTP-005 the same literal key belongs to a separate %s command namespace',
  async (role) => {
    const { principals, state } = fixture.outgoing;
    const job = await fixture.job();
    const senderScope = state.scope(
      principals.sender.tenantId,
      principals.sender.actorId,
      job.command,
    );
    const key = job.command.idempotency_key;
    const original = await state.stored(senderScope, key);
    const actor = principals[role];
    const command = { ...(await fixture.outgoing.command(actor)), idempotency_key: key };
    const scope = state.scope(actor.tenantId, actor.actorId, command);
    const sends = fixture.transport.sends.length;

    const accepted = await fixture.outgoing.accept(actor, command);

    expect(accepted.intent_id).not.toBe(original.intentId);
    expect(accepted.message_id).not.toBe(original.messageId);
    expect(await state.stored(scope, key)).toMatchObject({
      actorId: actor.actorId,
      intentId: accepted.intent_id,
      messageId: accepted.message_id,
    });
    expect(await state.stored(senderScope, key)).toEqual(original);
    expect(fixture.transport.sends).toHaveLength(sends);
  },
  20000,
);

it('HTTP-006 the same actor cannot reuse a committed key for another account', async () => {
  const { principals, state } = fixture.outgoing;
  const { sender } = principals;
  const job = await fixture.job();
  const key = job.command.idempotency_key;
  const command = { ...(await fixture.outgoing.command(sender, 1)), idempotency_key: key };
  expect(command.account_id).not.toBe(job.command.account_id);
  const scope = state.scope(sender.tenantId, sender.actorId, command);
  const counts = await state.counts(scope);
  const sends = fixture.transport.sends.length;

  const response = await fixture.outgoing.send(sender, command);

  expect(response.status).toBe(409);
  expect(MessageBoxApiError.parse(await response.json()).error.code).toBe('IDEMPOTENCY_CONFLICT');
  expect(await state.counts(scope)).toEqual(counts);
  expect(fixture.transport.sends).toHaveLength(sends);
}, 20000);

async function workerProjection(job: WorkerJob, status: MessageBoxDeliveryResponse['status']) {
  const { client, principals } = fixture.outgoing;
  const delivery = await client.get(
    principals.sender,
    'messages/' + job.seed.messageId + '/delivery',
  );
  expect(delivery.status).toBe(200);
  expect(MessageBoxDeliveryResponse.parse(await delivery.json())).toEqual({
    message_id: job.seed.messageId,
    initial_attempt_id: job.seed.attemptId,
    current_attempt_id: job.seed.attemptId,
    status,
    current_attempt_status: status,
    retryable: false,
    retry_eligible: false,
    retry_denial: 'not_retryable',
    delivery_note: null,
    conflict: false,
  });

  const history = await client.get(
    principals.sender,
    'subjects/' + job.seed.subjectId + '/history',
  );
  expect(history.status).toBe(200);
  const page = MessageBoxHistoryResponse.parse(await history.json());
  const message = MessageBoxHistoryMessage.parse(
    page.items.find((item) => item.id === job.seed.messageId),
  );
  expect(message).toMatchObject({
    direction: 'outbound',
    source: 'local',
    session_id: job.command.session_id,
    conversation_id: job.command.conversation_id,
    author: { kind: 'user', user_id: principals.sender.actorId },
    account: { id: job.command.account_id, messenger: 'telegram' },
    content: { kind: 'text', text: job.command.text },
    status,
  });
  return message;
}

it('HTTP-007 queued and committed sending project consistently before delivered reconciliation', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  const lookups = fixture.transport.lookups.length;
  const queued = await workerProjection(job, 'queued');
  expect(queued.external_message_id).toBeNull();
  expect(fixture.transport.sends).toHaveLength(sends);

  try {
    await fixture.configure('outcome-failure');
    expect((await fixture.execute(job)).ok).toBe(false);
    expect(await workerProjection(job, 'sending')).toEqual({ ...queued, status: 'sending' });

    await fixture.configure();
    fixture.transport.lookup = 'delivered';
    await fixture.expire(job);
    expect((await fixture.execute(job)).ok).toBe(true);
    expect(await workerProjection(job, 'delivered')).toEqual({
      ...queued,
      status: 'delivered',
      external_message_id: 'native-' + job.seed.messageId,
    });
    expect(fixture.transport.sends).toHaveLength(sends + 1);
    expect(fixture.transport.lookups.slice(lookups)).toEqual([job.seed.messageId]);
  } finally {
    fixture.transport.lookup = 'accepted';
    await fixture.configure();
  }
}, 30000);

it('HTTP-008 unknown and reconciled accepted preserve the original history identity', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  const lookups = fixture.transport.lookups.length;
  const queued = await workerProjection(job, 'queued');

  try {
    fixture.transport.mode = 'lost';
    expect((await fixture.execute(job)).ok).toBe(true);
    expect(await workerProjection(job, 'unknown')).toEqual({ ...queued, status: 'unknown' });
    await fixture.expire(job);
    expect((await fixture.execute(job)).ok).toBe(true);
    expect(await workerProjection(job, 'accepted')).toEqual({
      ...queued,
      status: 'accepted',
      external_message_id: 'native-' + job.seed.messageId,
    });
    expect(fixture.transport.sends).toHaveLength(sends + 1);
    expect(fixture.transport.lookups.slice(lookups)).toEqual([job.seed.messageId]);
  } finally {
    fixture.transport.mode = 'accepted';
  }
}, 30000);

it('HTTP-004 parallel replay preserves one dispatch and a group revoke hides its accepted result', async () => {
  const { principals, state } = fixture.outgoing;
  const { sender, admin } = principals;
  const job = await fixture.job();
  const scope = state.scope(sender.tenantId, sender.actorId, job.command);
  const counts = await state.counts(scope);
  const queued = await fixture.snapshot(job);
  const sends = fixture.transport.sends.length;
  const lookups = fixture.transport.lookups.length;
  const key = job.command.idempotency_key;

  const [first, second] = await Promise.all([
    fixture.outgoing.send(sender, job.command),
    fixture.outgoing.send(sender, job.command),
  ]);
  expect(first.status).toBe(202);
  expect(second.status).toBe(202);
  const firstReplay = MessageBoxOutgoingCommandResponse.parse(await first.json());
  const secondReplay = MessageBoxOutgoingCommandResponse.parse(await second.json());
  expect(secondReplay).toEqual(firstReplay);
  expect(firstReplay).toMatchObject({
    message_id: job.seed.messageId,
    initial_attempt_id: job.seed.attemptId,
    current_attempt_id: job.seed.attemptId,
    status: 'queued',
  });
  const changedText = await fixture.outgoing.send(sender, {
    ...job.command,
    text: 'Different synthetic text',
  });
  const changedOperation = await fixture.outgoing.client.post(
    sender,
    'subjects/' + job.seed.subjectId + '/session-commands',
    {
      action: 'close',
      idempotency_key: key,
      expected_version: job.command.expected_version,
      expected_assignment_version: job.command.expected_assignment_version,
      dialog_generation: job.command.dialog_generation,
      session_id: job.command.session_id,
    },
  );
  expect(changedText.status).toBe(409);
  expect(changedOperation.status).toBe(409);
  expect(MessageBoxApiError.parse(await changedText.json()).error.code).toBe(
    'IDEMPOTENCY_CONFLICT',
  );
  expect(MessageBoxApiError.parse(await changedOperation.json()).error.code).toBe(
    'IDEMPOTENCY_CONFLICT',
  );
  expect(await state.counts(scope)).toEqual(counts);
  expect(await fixture.snapshot(job)).toEqual(queued);
  expect(fixture.transport.sends).toHaveLength(sends);

  expect(await fixture.execute(job)).toEqual({ ok: true, result: 'settled' });
  const accepted = await fixture.snapshot(job);
  expect(accepted).toMatchObject({
    status: 'accepted',
    key: queued.key,
    attemptId: queued.attemptId,
  });
  expect((await fixture.outgoing.groups(admin, sender.actorId, [])).status).toBe(200);
  const revoked = await fixture.outgoing.send(sender, job.command);

  expect(revoked.status).toBe(404);
  const denial = MessageBoxApiError.parse(await revoked.json());
  expect(denial.error.code).toBe('RESOURCE_UNAVAILABLE');
  expect(JSON.stringify(denial)).not.toContain(firstReplay.intent_id);
  expect(JSON.stringify(denial)).not.toContain(firstReplay.message_id);
  expect(JSON.stringify(denial)).not.toContain(key);
  expect(await fixture.snapshot(job)).toEqual(accepted);
  expect(await state.counts(scope)).toMatchObject({
    messages: counts['messages'],
    outgoing_outbox: counts['outgoing_outbox'],
    dialog_commands: counts['dialog_commands'],
    send_attempts: counts['send_attempts'],
  });
  expect(fixture.transport.sends).toHaveLength(sends + 1);
  expect(fixture.transport.sends.at(-1)?.providerKey).toBe(queued.key);
  expect(fixture.transport.lookups).toHaveLength(lookups);
}, 20000);
