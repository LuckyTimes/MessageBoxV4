import { payload, associations, bindCount } from '../fixtures/outgoing-attachment-observation.js';
import { expect, it } from 'vitest';
import { originSuite } from '../fixtures/outgoing-origin-fixture.js';

const current = originSuite(true);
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
