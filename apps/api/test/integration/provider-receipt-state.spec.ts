import { z } from 'zod';
import { receiptBody, signReceipt } from '../fixtures/provider-receipt-wire.js';
import { beforeAll, afterAll, expect, it } from 'vitest';
import {
  openProviderReceiptFixture,
  type ProviderReceiptFixture,
} from '../fixtures/provider-receipt-fixture.js';
import { ProviderReceiptStorage } from '../fixtures/provider-receipt-storage-support.js';
import { ProviderBoundarySupport } from '../fixtures/provider-receipt-boundary.js';
let f: ProviderReceiptFixture;
let storage: ProviderReceiptStorage;
let boundary: ProviderBoundarySupport;
beforeAll(async () => {
  f = await openProviderReceiptFixture();
});
beforeAll(async () => {
  await f.prepareN2();
});
beforeAll(async () => {
  await f.start();
});
beforeAll(async () => {
  await f.loginOwner();
});
beforeAll(async () => {
  await f.loginAdmin();
  storage = new ProviderReceiptStorage(f);
  boundary = new ProviderBoundarySupport(f);
});
afterAll(async () => {
  await f.close();
});

it('PS01 equal maximum preserves observedAt and hint', async () => {
  await storage.advance('201', 10);
  await storage.unchanged('201', 10);
});
it('PS02 lower maximum preserves observedAt and hint', async () => {
  await storage.advance('202', 10);
  await storage.unchanged('202', 9);
});
it('PS03 higher maximum advances with server observedAt and exactly one hint', async () => {
  await storage.seed('203', { maximum: 10 });
  const prior = await f.access.database.admin.query(
    'SELECT (extract(epoch from clock_timestamp())*1000000)::bigint::text AS now',
  );
  const before = BigInt(z.object({ now: z.string() }).parse(prior.rows[0]).now);
  const timestamp = String(Math.floor(Date.now() / 1000) - 120);
  expect(
    await f.ok(signReceipt(f.key, { ...receiptBody('203'), max_message_id: 11 }, timestamp)),
  ).toEqual({
    operation: 'receipt',
    advanced: true,
  });
  const clock = await f.access.database.admin.query(
    'SELECT (extract(epoch from clock_timestamp())*1000000)::bigint::text AS now,(extract(epoch from observed_at)*1000000)::bigint::text AS observed FROM messaging.provider_read_watermarks WHERE tenant_id=$1 AND account_id=$2 AND external_conversation_id=$3',
    [f.key.tenantId, f.key.accountId, '203'],
  );
  const time = z.object({ now: z.string(), observed: z.string() }).parse(clock.rows[0]);
  expect(BigInt(time.observed)).toBeGreaterThanOrEqual(before);
  expect(BigInt(time.observed)).toBeLessThanOrEqual(BigInt(time.now));
  expect(BigInt(time.observed)).toBeGreaterThan(BigInt(timestamp) * 1000000n);

  expect(await storage.rows('203')).toMatchObject([
    { maximum: 11, epoch: '0', fingerprint: storage.fingerprint() },
  ]);
  expect(await f.effects.peer(f.key.tenantId, f.key.accountId, '203')).toEqual({
    watermarks: 1,
    hints: 1,
  });
});
it('PS04 tenant account and peer namespaces remain independent', async () => {
  const second = f.seed.keys[1];
  if (!second) throw Error('Second own key absent');
  await storage.advance('204', 10);
  await storage.advance('204', 20, 0, second);
  await storage.advance('204', 30, 0, f.foreignKey);
  await storage.advance('205', 40);
  expect(await storage.rows('204')).toMatchObject([{ maximum: 10 }]);
  expect(await storage.rows('204', second)).toMatchObject([{ maximum: 20 }]);
  expect(await storage.rows('204', f.foreignKey)).toMatchObject([{ maximum: 30 }]);
  expect(await storage.rows('205')).toMatchObject([{ maximum: 40 }]);
});
it('PS05 legacy pairedNULL equal and lower do not adopt provenance', async () => {
  await storage.seed('206', { maximum: 10, epoch: null, fingerprint: null });
  await storage.unchanged('206', 10);
  await storage.unchanged('206', 9);
  expect(await storage.rows('206')).toMatchObject([{ epoch: null, fingerprint: null }]);
});
it('PS06 legacy pairedNULL strictly higher adopts actual native provenance', async () => {
  await storage.seed('207', { maximum: 10, epoch: null, fingerprint: null });
  await storage.advance('207', 11);
  expect(await storage.rows('207')).toMatchObject([
    { maximum: 11, epoch: '0', fingerprint: storage.fingerprint() },
  ]);
});
it('PS07 newly reopened epoch accepts lower maximum in new namespace', async () => {
  const c = await boundary.route('208');
  await storage.advance(c.peer, 100);
  await boundary.cycle(c);
  await storage.advance(c.peer, 1, 2);
  expect(await storage.rows(c.peer)).toMatchObject([{ maximum: 1, epoch: '2' }]);
});
it('PS08 stored higher epoch fails unavailable without effects', async () => {
  await storage.seed('209', { maximum: 10, epoch: 1 });
  await f.deny(storage.signed('209', 11), 503, 'DEPENDENCY_UNAVAILABLE');
});
it('PS09 same epoch different native identity fails unavailable without effects', async () => {
  await storage.seed('210', { maximum: 10, fingerprint: 'a'.repeat(64) });
  await f.deny(storage.signed('210', 11), 503, 'DEPENDENCY_UNAVAILABLE');
});
it('PS10 actual previous-null CAS conflict preserves inserted winner without hint', async () => {
  await storage.cas('211', false);
});
it('PS11 actual existing CAS mismatch preserves changed provenance maximum without hint', async () => {
  await storage.cas('212', true);
});
it('PS12 actual SQL fault between watermark and hint rolls back and fresh retry succeeds', async () => {
  const peer = '213';
  await f.client.armStorage('fault', {
    tenantId: f.key.tenantId,
    accountId: f.key.accountId,
    peer,
  });
  const from = f.client.providerEvents.length;
  await f.deny(storage.signed(peer), 500, 'INTERNAL_ERROR');
  expect(f.client.providerEvents.slice(from)).toContainEqual({
    type: 'storage-fault',
    code: '22012',
  });
  expect(await f.effects.peer(f.key.tenantId, f.key.accountId, peer)).toEqual({
    watermarks: 0,
    hints: 0,
  });
  await storage.advance(peer);
  await f.healthy();
});
