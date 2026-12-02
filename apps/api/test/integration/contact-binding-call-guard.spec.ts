import { afterAll, beforeAll, expect, it } from 'vitest';
import { openBindingHttpFixture, type BindingHttpFixture } from '../fixtures/binding-http.js';
import { BindingCallProbe } from '../fixtures/binding-call-probe.js';
let f: BindingHttpFixture;
beforeAll(async () => {
  f = await openBindingHttpFixture();
});
afterAll(async () => {
  await f.close();
});
it('rejects binding with exact own empty ungranted call probe and recovers after exact positive-OID DROP', async () => {
  const s = await f.seed(),
    source = await f.seedState.subject(s);
  await f.seedState.message(s, source, { attachment: true });
  const before = await f.state.snapshot(s.tenantId),
    payload = f.payload(source, null);
  const probe = new BindingCallProbe(f.access.database.admin),
    name = await probe.createCallProbe();
  try {
    await f.error(await f.post(s, source, payload), 503, 'DEPENDENCY_UNAVAILABLE');
    expect(await f.state.snapshot(s.tenantId)).toEqual(before);
  } finally {
    await probe.dropCallProbe(name);
    f.observations.push(...probe.observations);
  }
  expect(await probe.callProbeAbsent(name)).toBe(true);
  await f.bound(await f.post(s, source, payload));
  expect(await f.state.rows(s.tenantId, 'messaging.contacts')).toHaveLength(1);
  expect(await f.state.rows(s.tenantId, 'messaging.dialog_commands')).toHaveLength(1);
});
