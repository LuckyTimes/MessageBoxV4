import { beforeAll, afterAll, beforeEach, afterEach, expect, it } from 'vitest';
import { MessageBoxApiError } from '@app/contracts';
import {
  openProviderReceiptFixture,
  type ProviderReceiptFixture,
} from '../fixtures/provider-receipt-fixture.js';
import { ProviderRaceSupport } from '../fixtures/provider-receipt-race-support.js';
import type { ProviderRoute } from '../fixtures/provider-receipt-boundary.js';
import { ProviderReceiptEffects } from '../fixtures/provider-receipt-effects.js';
import { openDatabaseFixture } from '../fixtures/database.js';
import { rawReceipt } from '../fixtures/provider-receipt-raw.js';
import { signReceipt } from '../fixtures/provider-receipt-wire.js';
let f: ProviderReceiptFixture;
let race: ProviderRaceSupport;
let c: ProviderRoute;
let sequence = 700;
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
  race = new ProviderRaceSupport(f);
});
beforeEach(async () => {
  c = await race.boundary.route(String(++sequence));
});
afterEach(async () => {
  await race.finish();
});
afterAll(async () => {
  await f.close();
});
it('PF01 actual fault after existing watermark UPDATE and hint rolls back both before fresh retry', async () => {
  await race.storage.advance(c.peer, 10);
  const before = await f.effects.snapshot(),
    from = f.client.providerEvents.length;
  await race.arm(c, 'receipt-fault');
  await f.deny(race.storage.signed(c.peer, 20), 500, 'INTERNAL_ERROR');
  expect(f.client.providerEvents.slice(from)).toContainEqual({
    type: 'race-fault',
    stage: 'watermark-and-hint',
    code: '22012',
  });
  expect(await f.effects.snapshot()).toEqual(before);
  expect(await race.storage.rows(c.peer)).toMatchObject([{ maximum: 10 }]);
  expect(await f.effects.peer(f.key.tenantId, f.key.accountId, c.peer)).toEqual({
    watermarks: 1,
    hints: 1,
  });
  await race.storage.advance(c.peer, 20);
  expect(await f.effects.peer(f.key.tenantId, f.key.accountId, c.peer)).toEqual({
    watermarks: 1,
    hints: 2,
  });
});
it('PF02 actual staged audit then SQL fault rolls back boundary journal and audit together', async () => {
  await race.boundary.archive(c, true);
  const body = await race.boundary.command(c, 'block'),
    before = await f.effects.snapshot();
  await race.arm(c, 'audit-fault');
  const from = f.client.providerEvents.length;
  await race.boundary.deny(c, body, 500, 'INTERNAL_ERROR');
  const events = f.client.providerEvents.slice(from);
  expect(events).toContainEqual({ type: 'audit-staged' });
  expect(events).toContainEqual({
    type: 'race-fault',
    stage: 'boundary-journal-audit',
    code: '22012',
  });
  expect(await f.effects.snapshot()).toEqual(before);
  expect(await race.boundary.publish(c, body)).toMatchObject({
    replayed: false,
    current: { epoch: 1, blocked: true },
  });
});
it('PF03 actual COMMIT precedes server response drop and fresh signed retry adds no duplicate', async () => {
  await race.arm(c, 'response-drop');
  const from = f.client.providerEvents.length,
    result = await race.receipt(c, 20);
  expect('error' in result).toBe(true);
  await f.client.raceEvent('response-dropped', from);
  const events = f.client.providerEvents.slice(from);
  const scoped = events.find((event) => event.type === 'drop-scope');
  const committed = events.find((event) => event.type === 'transaction-commit');
  const dropped = events.find((event) => event.type === 'response-dropped');
  expect(scoped?.pid).toBeTypeOf('number');
  expect(committed?.pid).toBe(scoped?.pid);
  expect(dropped?.pid).toBe(scoped?.pid);
  expect(events.indexOf(committed ?? { type: 'fatal' })).toBeLessThan(
    events.indexOf(dropped ?? { type: 'fatal' }),
  );
  const observer = await openDatabaseFixture('generated');
  try {
    const effects = new ProviderReceiptEffects(observer.admin, [f.key.tenantId]);
    expect(await effects.watermark(f.key.tenantId, f.key.accountId, c.peer)).toMatchObject([
      { maximum: 20 },
    ]);
    expect(await effects.peer(f.key.tenantId, f.key.accountId, c.peer)).toEqual({
      watermarks: 1,
      hints: 1,
    });
  } finally {
    await observer.close();
  }
  const before = await f.effects.snapshot();
  await race.accepted(race.receipt(c, 20), false);
  expect(await f.effects.snapshot()).toEqual(before);
  f.observations.push({ kind: 'actual-commit-before-server-drop', events });
});
it('PF04 child after real faults and response drop safely handles mixed denials then fresh update', async () => {
  expect(f.client.providerEvents.some((event) => event.type === 'race-fault')).toBe(true);
  expect(f.client.providerEvents.some((event) => event.type === 'response-dropped')).toBe(true);
  await race.storage.advance(c.peer, 10);
  const before = await f.effects.snapshot();
  for (const body of [Buffer.from([0xc3, 0x28]), Buffer.from('{}')]) {
    const response = await rawReceipt(f.client.base, signReceipt(f.key, body));
    expect(response.status).toBe(401);
    expect(MessageBoxApiError.parse(JSON.parse(response.text)).error.code).toBe(
      'AUTHENTICATION_REQUIRED',
    );
  }
  await f.deny(race.storage.signed(c.peer, 20, 1), 404, 'RESOURCE_UNAVAILABLE');
  expect(await f.effects.snapshot()).toEqual(before);
  await race.storage.advance(c.peer, 20);
  expect(await f.effects.peer(f.key.tenantId, f.key.accountId, c.peer)).toEqual({
    watermarks: 1,
    hints: 2,
  });
  await f.healthy();
});
