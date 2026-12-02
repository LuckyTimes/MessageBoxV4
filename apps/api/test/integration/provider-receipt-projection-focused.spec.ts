import { beforeAll, afterAll, beforeEach, afterEach, expect, it } from 'vitest';
import {
  openProviderReceiptFixture,
  type ProviderReceiptFixture,
} from '../fixtures/provider-receipt-fixture.js';
import { ProviderReceiptStorage } from '../fixtures/provider-receipt-storage-support.js';
import {
  ProviderBoundarySupport,
  type ProviderRoute,
} from '../fixtures/provider-receipt-boundary.js';
let f: ProviderReceiptFixture;
let storage: ProviderReceiptStorage;
let boundary: ProviderBoundarySupport;
let c: ProviderRoute;
let id: string;
let malformed: ProviderRoute;
let control: string;
const invalidIds: string[] = [];
let sequence = 500;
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
beforeAll(async () => {
  malformed = await boundary.route('506');
  control = await boundary.message(malformed);
  for (const external of [
    'bad',
    malformed.peer + ':-1',
    malformed.peer + ':01',
    malformed.peer + ':2147483648',
    '0:1',
    '01:1',
  ]) {
    invalidIds.push(await boundary.message(malformed, external));
  }
});
beforeEach(async () => {
  c = await boundary.route(String(++sequence));
  id = await boundary.message(c);
});
afterEach(async () => {
  await f.restore();
});
afterAll(async () => {
  await f.close();
});

it('PP06 malformed negative leadingzero and outofrange message IDs remain null', async () => {
  await storage.advance(malformed.peer);
  const page = await boundary.history(malformed);
  expect(invalidIds).toHaveLength(6);
  for (const message of invalidIds) {
    const entry = page.items.find((item) => item.id === message);
    expect(entry).toMatchObject({ kind: 'message', id: message, provider_read: null });
  }
  expect(page.items.find((item) => item.id === control)).toMatchObject({
    kind: 'message',
    id: control,
    provider_read: { state: 'read' },
  });
});
it('PP13 provider fact leaves send status local receipts and actual session unread unchanged', async () => {
  const session = await boundary.startSession(c);
  await f.seed.history.message(f.principal, c.subject, {
    sessionId: session,
    source: 'live',
    direction: 'inbound',
  });
  const before = await f.effects.snapshot();
  expect(await boundary.unread(c)).toBe(1);
  await storage.advance(c.peer);
  const after = await f.effects.snapshot();
  expect(after['messaging.message_reads']).toBe(before['messaging.message_reads']);
  expect(after['messaging.change_intents']).toBe(before['messaging.change_intents']);
  expect(after['audit.events']).toBe(before['audit.events']);
  expect(await boundary.unread(c)).toBe(1);
  expect(await boundary.projection(c, id)).toMatchObject({
    status: 'delivered',
    provider_read: { state: 'read' },
  });
});
