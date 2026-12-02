import { payload, associations, bindCount } from '../fixtures/outgoing-attachment-observation.js';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { originSuite } from '../fixtures/outgoing-origin-fixture.js';

const current = originSuite(true);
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
