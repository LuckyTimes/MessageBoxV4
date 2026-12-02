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
it.each(['account-groups', 'finalize', 'identity', 'audit-fatal'] as const)(
  'rolls back all owners after actual SQL fault following %s writes',
  async (mode) => {
    const s = await f.base.seed(),
      id = f.base.account(s);
    await f.base.state.initialSelection(s, [id]);
    const before = await f.state.read(s, id);
    await f.base.http.arm(s, mode);
    const pending = f.put(s, []);
    try {
      expect(await f.base.http.marker('staged')).toMatchObject({ stage: mode });
      expect([500, 503]).toContain((await pending).status);
      expect(await f.state.read(s, id)).toEqual(before);
      await f.base.http.marker('finished');
      expect(f.base.http.events.filter((e) => e.type === 'finished').map((e) => e.closed)).toEqual([
        true,
      ]);
    } finally {
      await Promise.allSettled([pending]);
    }
  },
);
it('rolls back pruning and Identity changes after original CSRF rotates at actual final await', async () => {
  const s = await f.base.seed(),
    id = f.base.account(s);
  await f.base.state.initialSelection(s, [id]);
  const before = await f.state.read(s, id);
  expect(await f.base.state.runtimeCsrfWritable()).toBe(false);
  await f.base.http.arm(s, 'account-final-csrf');
  const pending = f.put(s, []);
  try {
    expect(await f.base.http.marker('staged')).toMatchObject({ stage: 'account-business-audit' });
    await f.base.http.marker('consumer');
    await f.base.http.marker('paused');
    await f.base.state.csrf(s);
    await f.base.http.release();
    const r = await pending;
    expect(r.status).toBe(403);
    expect(MessageBoxApiError.parse(await r.json()).error.code).toBe('ACCESS_DENIED');
    expect(await f.state.read(s, id)).toEqual(before);
    await f.base.state.csrf(s, true);
    expect((await f.put(s, [])).status).toBe(200);
    expect(await f.state.read(s, id)).toMatchObject({
      identityIntents: 1,
      accessIntents: 1,
      audits: 1,
    });
  } finally {
    await f.base.http.release();
    await Promise.allSettled([pending]);
  }
});
