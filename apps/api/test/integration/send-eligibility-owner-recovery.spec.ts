import { beforeEach, afterEach, expect, it } from 'vitest';
import {
  openSendEligibilityFixture,
  type SendEligibilityFixture,
} from '../fixtures/send-eligibility.js';
let f: SendEligibilityFixture;
beforeEach(async () => {
  f = await openSendEligibilityFixture();
});
afterEach(async () => {
  await f.close();
});
it('reads all101 current enabled connected physical accounts through two actual owning batches', async () => {
  const s = await f.base.seed({ accounts: 101 });
  await f.state.online(s);
  const before = await f.state.snapshot(s);
  const result = await f.candidates(s);
  expect(result).toMatchObject({
    status: 'found',
    accountIds: s.accountIds,
    accessRevision: 1,
    accessConfigVersion: 7,
  });
  expect(f.base.http.events.filter((e) => e.stage === 'send-owner').map((e) => e.count)).toEqual([
    100, 1,
  ]);
  expect(await f.state.snapshot(s)).toEqual(before);
});
it('fails the real owning account SELECT and restores the exact adapter after actual SQL failure', async () => {
  const s = await f.base.seed();
  await f.state.online(s);
  const before = await f.state.snapshot(s);
  expect(await f.guard(s, 'database-error')).toMatchObject({
    status: 'rejected',
    errorCode: 'DEPENDENCY_UNAVAILABLE',
  });
  expect(await f.state.snapshot(s)).toEqual(before);
  expect(await f.candidates(s, [f.base.account(s)])).toMatchObject({
    status: 'found',
    accountIds: [f.base.account(s)],
  });
});
