import { beforeAll, afterAll, expect, it } from 'vitest';
import { WorkerFixture } from '../fixtures/outbound-worker-fixture.js';
let fixture: WorkerFixture;
beforeAll(async () => {
  fixture = await WorkerFixture.open();
});
afterAll(async () => {
  await fixture.close();
});
it('WORKER-001 dispatches committed actualHTTP intent through genuine original-session DI and registered transport', async () => {
  const job = await fixture.job();
  const before = await fixture.snapshot(job);
  const result = await fixture.execute(job);
  expect(result).toEqual({ ok: true, result: 'settled' });
  const after = await fixture.snapshot(job);
  expect(after.status).toBe('accepted');
  expect(after.messageStatus).toBe('accepted');
  expect(after.key).toBe(before.key);
  expect(after.author).toEqual(before.author);
  expect(after.session).toBe(before.session);
  expect(after.initiations).toBe('1');
  expect(fixture.transport.sends).toHaveLength(1);
  expect(fixture.transport.native.size).toBe(1);
  expect(await fixture.execute(job)).toEqual({ ok: true, result: 'busy' });
  expect(fixture.transport.sends).toHaveLength(1);
});
