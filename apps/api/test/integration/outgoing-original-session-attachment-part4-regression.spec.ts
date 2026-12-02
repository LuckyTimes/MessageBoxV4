import { payload, associations, bindCount } from '../fixtures/outgoing-attachment-observation.js';
import { expect, it } from 'vitest';
import { originSuite } from '../fixtures/outgoing-origin-fixture.js';

const current = originSuite(true);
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
