import { beforeEach, afterEach, expect, it } from 'vitest';
import { MessageBoxApiError } from '@app/contracts';
import {
  openAccountGroupPolicyFixture,
  type AccountGroupPolicyFixture,
} from '../fixtures/account-group-policy.js';
let f: AccountGroupPolicyFixture;
beforeEach(async () => {
  f = await openAccountGroupPolicyFixture();
});
afterEach(async () => {
  await f.close();
});
it('serializes actual same-version account mutations under exclusive tenant fence', async () => {
  const s = await f.base.seed();
  await f.base.http.arm(s, 'account-race');
  const first = f.put(s, []);
  try {
    await f.base.http.marker('paused');
    const second = await f.put(s, [f.base.group(s, 1)]);
    expect(second.status).toBe(409);
    await f.base.http.release();
    expect((await first).status).toBe(200);
    const stale = await f.put(s, [f.base.group(s, 1)]);
    expect(stale.status).toBe(409);
    expect(MessageBoxApiError.parse(await stale.json()).error.code).toBe('VERSION_CONFLICT');
    expect(await f.state.read(s, f.base.account(s))).toMatchObject({
      groupIds: [],
      accessRevision: '2',
      accessIntents: 1,
      audits: 1,
    });
  } finally {
    await f.base.http.release();
    await Promise.allSettled([first]);
  }
});
it('denies prepared account mutation after session revocation before admission', async () => {
  const s = await f.base.seed(),
    id = f.base.account(s),
    before = await f.state.read(s, id);
  await f.base.http.arm(s, 'account-discovery');
  const pending = f.put(s, []);
  try {
    await f.base.http.marker('discovered');
    await f.base.state.revoke(s);
    await f.base.http.release();
    expect([401, 403]).toContain((await pending).status);
    expect(await f.state.read(s, id)).toEqual(before);
  } finally {
    await f.base.http.release();
    await Promise.allSettled([pending]);
  }
});
