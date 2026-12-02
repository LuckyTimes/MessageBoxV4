import { beforeAll, afterAll, expect, it } from 'vitest';
import { z } from 'zod';
import { WorkerFixture } from '../fixtures/outbound-worker-fixture.js';
let fixture: WorkerFixture;
beforeAll(async () => {
  fixture = await WorkerFixture.open();
});
afterAll(async () => {
  await fixture.close();
});
it('DISCOVERY-001 finite real runtime routing pages recover a committed job without a caller principal or tenant bypass', async () => {
  const job = await fixture.job();
  let found = false;
  for (let page = 0; page < 8 && !found; page++) {
    const response = await fetch(fixture.outgoing.client.base + '/__worker/pending');
    expect(response.status).toBe(200);
    const result = z
      .object({ count: z.number().max(16), ids: z.array(z.uuid()).max(16) })
      .parse(await response.json());
    expect(result.count).toBe(result.ids.length);
    found = result.ids.includes(job.seed.outboxId);
  }
  expect(found).toBe(true);
  expect((await fixture.execute(job)).ok).toBe(true);
});
