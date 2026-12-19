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
it('rejects canonical duplicate account IDs without repairing or truncating input', async () => {
  const s = await f.base.seed();
  await f.state.online(s);
  const id = f.base.account(s);
  expect(await f.candidates(s, [id, id.toUpperCase()])).toMatchObject({
    status: 'rejected',
    errorCode: 'VALIDATION_FAILED',
  });
});
it('captures a directly mutable request array before the first actual service await', async () => {
  const s = await f.base.seed();
  await f.state.online(s);
  const id = f.base.account(s);
  expect(
    await f.base.http.eligibility(s, { operation: 'immutable', accountIds: [id] }),
  ).toMatchObject({ status: 'found', accountIds: [id] });
});
it.each([
  'closed',
  'unregistered',
  'foreign-facts',
  'missing-lock',
  'full',
  'dialog',
  'duplicate-registration',
  'fake-context',
] as const)(
  'fails closed for the explicit %s guard without empty-success fallback',
  async (kind) => {
    const s = await f.base.seed();
    await f.state.online(s);
    const before = await f.state.snapshot(s);
    expect(await f.guard(s, kind)).toMatchObject({ status: 'rejected' });
    expect(await f.state.snapshot(s)).toEqual(before);
  },
);
it('accepts an explicit zero candidate request while still reading current policy', async () => {
  const s = await f.base.seed();
  expect(await f.candidates(s, [])).toMatchObject({
    status: 'found',
    accountIds: [],
    accessConfigVersion: 7,
  });
});
