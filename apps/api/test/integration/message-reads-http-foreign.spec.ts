import { afterAll, afterEach, beforeAll, beforeEach, it } from 'vitest';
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
it('H12 foreigntenant UUID is not eligible and leaks no count', async () => {
  const auth = await f.access.seed({ role: 'manager', actorOwner: false, targetOwner: false });
  f.tenants.push(auth.tenantId);
  const seed = await f.policy.seed(auth, { actorRole: 'manager', accounts: 1 });
  await f.seedState.configureAccounts(seed);
  const other = { ...seed, csrf: '' },
    subject = await f.seedState.subject(other);
  const bad = await f.seedState.message(other, subject);
  await f.http.deny(await f.post(c, f.body(c, [c.message, bad])), 404, 'RESOURCE_UNAVAILABLE');
  await f.http.unchanged(c);
});
