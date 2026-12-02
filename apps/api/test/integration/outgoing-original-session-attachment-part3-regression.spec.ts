import { payload, associations, bindCount } from '../fixtures/outgoing-attachment-observation.js';
import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { originSuite } from '../fixtures/outgoing-origin-fixture.js';

const current = originSuite(true);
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
