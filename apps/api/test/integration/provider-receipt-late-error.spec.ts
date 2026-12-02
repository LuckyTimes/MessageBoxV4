import { beforeAll, afterAll, expect, it } from 'vitest';
import {
  openProviderReceiptFixture,
  type ProviderReceiptFixture,
} from '../fixtures/provider-receipt-fixture.js';
import { rawReceipt } from '../fixtures/provider-receipt-raw.js';
import { signReceipt } from '../fixtures/provider-receipt-wire.js';
let f: ProviderReceiptFixture;
beforeAll(async () => {
  f = await openProviderReceiptFixture();
});
beforeAll(async () => {
  await f.prepare();
});
beforeAll(async () => {
  await f.start();
});
beforeAll(async () => {
  await f.loginOwner();
});
beforeAll(async () => {
  await f.loginAdmin();
});
afterAll(async () => {
  await f.close();
});
it('PR17 timing barrier exposes actual late reset with production handler', async () => {
  const s = signReceipt(f.key),
    before = await f.effects.snapshot(),
    from = f.client.providerEvents.length;
  await f.client.armEndBarrier();
  const response = await rawReceipt(f.client.base, s, { mode: 'late-abort' });
  expect(response.status).toBe(401);
  const witness = await f.client.streamError(from);
  expect(witness).toMatchObject({
    event: 'error',
    code: 'ECONNRESET',
    rejected: true,
    headersSent: true,
    status: 401,
  });
  expect(witness.listeners).toBeGreaterThanOrEqual(1);
  expect(f.client.providerEvents.slice(from).some((e) => e.type === 'stream-aborted')).toBe(true);
  await f.client.barrierReleased(from);
  expect(response.elapsed).toBeLessThan(2500);
  expect(await f.effects.snapshot()).toEqual(before);
  await f.healthy();
  f.observations.push({ kind: 'late-error', timingFault: 'response-end-barrier-150ms', witness });
});
