import { payload, bindCount } from '../fixtures/outgoing-attachment-observation.js';
import { expect, it } from 'vitest';
import { originSuite } from '../fixtures/outgoing-origin-fixture.js';

const current = originSuite(true);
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
