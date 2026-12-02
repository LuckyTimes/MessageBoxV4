import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import {
  openMessageReadsFixture,
  type MessageReadsFixture,
  type ReadCase,
} from '../fixtures/message-reads-fixture.js';
let f: MessageReadsFixture, c: ReadCase;
beforeAll(async () => {
  f = await openMessageReadsFixture();
});
beforeAll(async () => {
  await f.prepare();
});
beforeAll(async () => {
  await f.loginOwner();
});
beforeAll(async () => {
  await f.loginViewer();
});
beforeEach(async () => {
  c = await f.case();
});
afterEach(async () => {
  f.release();
  await f.restoreAccounts();
});
afterAll(async () => {
  await f.close();
});
it('R13 actual SQL fault after receipt insertion rolls back receipt intent and audit', async () => {
  await f.arm(c, 'fault-read');
  const from = f.client.events.length;
  await f.http.deny(await f.post(c), 500, 'INTERNAL_ERROR');
  expect((await f.client.wait('fault', () => true, from)).code).toBe('22012');
  await f.http.unchanged(c);
  await f.http.ok(await f.post(c), [c.message], 0);
});
