import { beforeEach, afterEach, expect, it } from 'vitest';
import {
  openSendEligibilityFixture,
  type SendEligibilityFixture,
} from '../fixtures/send-eligibility.js';
import type { EligibilityStatus } from '../fixtures/send-eligibility-state.js';
let f: SendEligibilityFixture;
beforeEach(async () => {
  f = await openSendEligibilityFixture();
});
afterEach(async () => {
  await f.close();
});
it.each(['manager', 'supervisor'] as const)(
  'uses actual %s current groups instead of role elevation',
  async (actorRole) => {
    const s = await f.base.seed({ actorRole });
    await f.state.online(s);
    expect(await f.candidates(s)).toMatchObject({
      status: 'found',
      accountIds: [f.base.account(s)],
    });
  },
);
it('applies stored selected last even for an administrator', async () => {
  const s = await f.base.seed();
  await f.state.online(s);
  await f.state.selected(s, [f.base.account(s)]);
  expect(await f.candidates(s)).toMatchObject({ status: 'found', accountIds: [f.base.account(s)] });
});
it('retains actual read access while selected-empty denies all sending candidates', async () => {
  const s = await f.base.seed({ actorRole: 'manager' });
  await f.state.online(s);
  await f.state.selected(s, []);
  const result = await f.candidates(s);
  expect(result).toMatchObject({
    status: 'found',
    accountIds: [],
    readAccountIds: [f.base.account(s)],
  });
});
const unavailable: EligibilityStatus[] = [
  'disabled',
  'disconnected',
  'unknown',
  'archived',
  'deleted',
];
it.each(unavailable)(
  'excludes the actual %s account without changing stored selected state',
  async (status) => {
    const s = await f.base.seed();
    await f.state.online(s);
    const id = f.base.account(s);
    await f.state.selected(s, [id]);
    await f.state.status(s, id, status);
    const before = await f.state.snapshot(s);
    expect(await f.candidates(s, [id])).toMatchObject({ status: 'found', accountIds: [] });
    expect(await f.state.snapshot(s)).toEqual(before);
  },
);
it('rereads current owner observations and current stored selections after separate changes', async () => {
  const s = await f.base.seed();
  await f.state.online(s);
  const id = f.base.account(s);
  expect(await f.candidates(s, [id])).toMatchObject({ accountIds: [id] });
  await f.state.status(s, id, 'disconnected');
  expect(await f.candidates(s, [id])).toMatchObject({ accountIds: [] });
  await f.state.status(s, id, 'online');
  await f.state.selected(s, []);
  expect(await f.candidates(s, [id])).toMatchObject({ accountIds: [] });
});
it('fails closed on an existing user whose explicit Access policy is missing', async () => {
  const s = await f.base.seed();
  await f.state.online(s);
  await f.state.removePolicy(s);
  expect(await f.candidates(s)).toMatchObject({
    status: 'rejected',
    errorCode: 'DEPENDENCY_UNAVAILABLE',
  });
});
it('fails closed on missing required account assignment state', async () => {
  const s = await f.base.seed();
  await f.state.online(s);
  await f.state.removeAccountState(s, f.base.account(s));
  expect(await f.candidates(s)).toMatchObject({
    status: 'rejected',
    errorCode: 'DEPENDENCY_UNAVAILABLE',
  });
});
