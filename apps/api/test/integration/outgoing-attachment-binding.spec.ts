import { registerOutgoingAttachmentLockCases } from '../fixtures/outgoing-attachment-lock-cases.js';
import { payload, associations, bindCount } from '../fixtures/outgoing-attachment-observation.js';
import { z } from 'zod';
import { randomUUID, createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { outgoingSuite } from '../fixtures/outgoing-native-case.js';

const current = outgoingSuite();
it('ATOMIC-001 correct existing server message, receipt, one consume and identical replay', async () => {
  const c = current();
  await payload(c);
  const offset = c.f.client.events.length;
  const result = await c.accepted(await c.send());
  await c.added();
  const records = await associations(c);
  expect(records).toHaveLength(1);
  expect(records[0]).toMatchObject({
    payload: {
      tenantId: c.actor.tenantId,
      actorId: c.actor.actorId,
      subjectId: c.request.subject_id,
      accountId: c.request.account_id,
      conversationId: c.request.conversation_id,
      dialogGeneration: c.request.dialog_generation,
      accountGeneration: z
        .object({ generation: z.number() })
        .parse(
          (
            await c.f.state.admin.query(
              'SELECT account_generation::float8 AS generation FROM connections.accounts WHERE tenant_id=$1 AND id=$2',
              [c.actor.tenantId, c.request.account_id],
            )
          ).rows[0],
        ).generation,
      credentialBindingHash: createHash('sha256').update(c.actor.cookie).digest('hex'),
      attachmentId: c.request.attachment_ids[0],
      messageId: result.message_id,
      kind: 'document',
      bytes: 1,
      durationSeconds: null,
      sha256: 'a'.repeat(64),
    },
  });
  const receipt = z
    .object({ payload: z.object({ messageAttachmentId: z.uuid() }) })
    .parse(records[0]);
  expect((await c.stored()).attachments).toEqual([receipt.payload.messageAttachmentId]);
  expect(
    c.f.client.events.slice(offset).filter((e) => e.stage === 'binding-required-locks'),
  ).toEqual([{ type: 'payload', stage: 'binding-required-locks', count: 2 }]);
  expect(bindCount(c, offset)).toBe(1);
  await c.baseline();
  expect(await c.accepted(await c.send())).toEqual(result);
  await c.unchanged();
  expect(bindCount(c, offset)).toBe(1);
  expect(await associations(c)).toHaveLength(1);
});
it('ATOMIC-002 voice binding and post-transfer replay use original message without consume', async () => {
  const c = current();
  await c.groups(c.actor.groupIds);
  await payload(c, 'voice');
  const offset = c.f.client.events.length;
  const result = await c.accepted(await c.send());
  expect((await c.f.transfer(c.actor, c.request, z.uuid().parse(c.actor.groupIds[1]))).status).toBe(
    200,
  );
  await c.baseline();
  expect(await c.accepted(await c.send())).toEqual(result);
  await c.unchanged();
  expect(bindCount(c, offset)).toBe(1);
});
const failedBindings = [
  'bind-error',
  'bind-noop',
  'bind-empty',
  'bind-drift',
  'bind-missing',
  'bind-foreign',
  'bound-drift',
  'missing-hash',
  'cancelled',
  'drift',
] as const;
it.each(failedBindings)('ATOMIC-003 %s rolls back intent and association', async (mode) => {
  const c = current();
  await payload(c, mode);
  await c.denied(await c.send(), 503);
  await c.unchanged();
  expect(await associations(c)).toEqual([]);
  await c.f.client.control({ type: 'payload', mode: 'document', subjectId: c.request.subject_id });
  await c.accepted(await c.send());
  await c.added();
  expect(await associations(c)).toHaveLength(1);
});
it.each(['before-commit', 'command', 'change-intent'] as const)(
  'ATOMIC-004 injected %s failure leaves no partial binding',
  async (stage) => {
    const c = current();
    await payload(c);
    await c.f.client.control({
      type: 'arm',
      operation: 'send',
      action: 'fault',
      stage,
      tenantId: c.actor.tenantId,
      subjectId: c.request.subject_id,
      accountId: c.request.account_id,
    });
    const denied = await c.denied(await c.send(), stage === 'before-commit' ? 409 : 503);
    if (stage === 'before-commit') expect(denied.error.code).toBe('COMMAND_OUTCOME_UNKNOWN');
    await c.unchanged();
    expect(await associations(c)).toEqual([]);
    await c.f.client.control({ type: 'reset' });
    await c.f.client.control({
      type: 'payload',
      mode: 'document',
      subjectId: c.request.subject_id,
    });
    await c.accepted(await c.send());
    await c.added();
    expect(await associations(c)).toHaveLength(1);
  },
);
it('ATOMIC-005 changed key payload conflicts without second consume', async () => {
  const c = current();
  await payload(c);
  const offset = c.f.client.events.length;
  await c.accepted(await c.send());
  await c.baseline();
  await c.denied(await c.send({ ...c.request, text: 'different payload' }), 409);
  await c.unchanged();
  expect(bindCount(c, offset)).toBe(1);
});
it.each(['cancelled', 'replay-stale', 'missing-hash', 'bound-drift'] as const)(
  'ATOMIC-006 %s replay freshly denies without consuming',
  async (mode) => {
    const c = current();
    await payload(c);
    const offset = c.f.client.events.length;
    await c.accepted(await c.send());
    await c.baseline();
    const original = await associations(c);
    await c.f.client.control({ type: 'payload', mode, subjectId: c.request.subject_id });
    await c.denied(await c.send(), 503);
    await c.unchanged();
    expect(await associations(c)).toEqual(original);
    expect(bindCount(c, offset)).toBe(1);
  },
);
it('ATOMIC-007 revoked membership rejects attachment replay before disclosure', async () => {
  const c = current();
  await payload(c);
  const offset = c.f.client.events.length;
  await c.accepted(await c.send());
  await c.baseline();
  await c.setting('membership-enabled', c.actor.actorId, false);
  await c.denied(await c.send(), 401);
  await c.unchanged();
  expect(bindCount(c, offset)).toBe(1);
});
it('ATOMIC-008 browser messageId and proof are rejected at strict boundary', async () => {
  const c = current();
  await payload(c);
  await c.denied(await c.send({ ...c.request, message_id: randomUUID(), proof: {} }), 400);
  await c.unchanged();
  expect(await associations(c)).toEqual([]);
});
it('ATOMIC-009 unchanged literal text and idempotent retry', async () => {
  const c = current();
  c.command = { ...c.request, text: 'Text\r\n😀 literal' };
  const result = await c.accepted(await c.send());
  await c.added();
  expect((await c.stored()).text).toBe(c.request.text);
  await c.baseline();
  expect(await c.accepted(await c.send())).toEqual(result);
  await c.unchanged();
});

it('ATOMIC-010 simultaneous identical attachment retries consume once', async () => {
  const c = current();
  await payload(c);
  const offset = c.f.client.events.length;
  const [first, second] = await Promise.all([c.send(), c.send()]);
  const winner = first.status === 202 ? first : second;
  const other = first.status === 202 ? second : first;
  const result = await c.accepted(winner);
  if (other.status === 409) {
    const denied = await c.denied(other, 409);
    expect(denied.error.code).toBe('TRANSACTION_BUSY');
    expect(await c.accepted(await c.send())).toEqual(result);
  } else expect(await c.accepted(other)).toEqual(result);
  await c.added();
  expect(await associations(c)).toHaveLength(1);
  expect(bindCount(c, offset)).toBe(1);
});
it('ATOMIC-011 actual COMMIT connection loss rolls back association and message', async () => {
  const c = current();
  await payload(c);
  const offset = c.f.client.events.length;
  await c.f.client.control({
    type: 'arm',
    operation: 'send',
    action: 'disconnect',
    stage: 'before-commit',
    tenantId: c.actor.tenantId,
    subjectId: c.request.subject_id,
    accountId: c.request.account_id,
  });
  const denied = await c.denied(await c.send(), 409);
  expect(denied.error.code).toBe('COMMAND_OUTCOME_UNKNOWN');
  await c.unchanged();
  expect(await associations(c)).toEqual([]);
  expect(
    c.f.client.events.slice(offset).filter((e) => e.type === 'connection-closed'),
  ).toHaveLength(1);
  await c.f.client.control({ type: 'payload', mode: 'document', subjectId: c.request.subject_id });
  await c.accepted(await c.send());
  await c.added();
  expect(await associations(c)).toHaveLength(1);
});

const bindingFields = [
  'tenantId',
  'actorId',
  'subjectId',
  'accountId',
  'conversationId',
  'dialogGeneration',
  'accountGeneration',
  'provider',
  'attachmentId',
  'kind',
  'bytes',
  'durationSeconds',
  'sha256',
  'messageId',
  'messageAttachmentId',
] as const;
it.each(bindingFields)(
  'ATOMIC-012 forged %s binding receipt rejects atomically',
  async (bindingMismatch) => {
    const c = current();
    await payload(c);
    await c.f.client.control({
      type: 'payload',
      mode: 'bind-mismatch',
      subjectId: c.request.subject_id,
      bindingMismatch,
    });
    await c.denied(await c.send(), 503);
    await c.unchanged();
    expect(await associations(c)).toEqual([]);
  },
);
it('ATOMIC-013 closed session permits historical attachment replay without consume', async () => {
  const c = current();
  await payload(c);
  const offset = c.f.client.events.length;
  const result = await c.accepted(await c.send());
  expect((await c.f.session(c.actor, c.request.subject_id, 'close')).status).toBe(200);
  await c.baseline();
  expect(await c.accepted(await c.send())).toEqual(result);
  await c.unchanged();
  expect(bindCount(c, offset)).toBe(1);
});

registerOutgoingAttachmentLockCases(current);
