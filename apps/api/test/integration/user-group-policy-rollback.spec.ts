import { MessageBoxApiError } from '@app/contracts';
import { afterEach, beforeEach, expect, it } from 'vitest';
import {
  openUserGroupPolicyFixture,
  paired,
  type UserGroupPolicyFixture,
} from '../fixtures/user-group-policy.js';

let fixture: UserGroupPolicyFixture;
beforeEach(async () => {
  fixture = await openUserGroupPolicyFixture();
});
afterEach(async () => {
  await fixture.close();
});

it.each(['groups', 'finalize', 'identity', 'audit-fatal'] as const)(
  'rolls back all real owners after SQL fault following actual %s writes',
  async (mode) => {
    const s = await fixture.seed();
    const before = await fixture.state.read(s);
    const current = await fixture.page(s);
    await fixture.http.arm(s, mode);
    const pending = fixture.http.put(s, 'groups', {
      ...paired(current),
      groupIds: [fixture.group(s, 1)],
    });
    try {
      expect(await fixture.http.marker('staged')).toMatchObject({ stage: mode });
      const response = await pending;
      expect([500, 503]).toContain(response.status);
      expect(await fixture.state.read(s)).toEqual(before);
      await fixture.http.marker('finished', 2);
      expect(
        fixture.http.events
          .filter((event) => event.type === 'finished')
          .every((event) => event.closed === true),
      ).toBe(true);
    } finally {
      await Promise.allSettled([pending]);
    }
  },
);
it('commits business effects but rolls back an actual optional audit savepoint SQL failure', async () => {
  const s = await fixture.seed();
  const current = await fixture.page(s);
  await fixture.http.arm(s, 'audit-savepoint');
  const pending = fixture.http.put(s, 'groups', {
    ...paired(current),
    groupIds: [fixture.group(s, 1)],
  });
  try {
    await fixture.http.marker('staged');
    expect((await pending).status).toBe(200);
    expect(await fixture.state.read(s)).toMatchObject({
      identityVersion: '9007199254740994',
      accessVersion: '12',
      accessRevision: '2',
      identityIntents: 1,
      accessIntents: 1,
      audits: 0,
    });
  } finally {
    await Promise.allSettled([pending]);
  }
});
it('clears an old unavailable selected account explicitly without demanding fabricated owner proof', async () => {
  const s = await fixture.seed();
  await fixture.state.initialSelection(s, [fixture.account(s)]);
  await fixture.access.database.admin.query(
    'DELETE FROM connections.accounts WHERE tenant_id=$1 AND id=$2',
    [s.tenantId, fixture.account(s)],
  );
  expect((await fixture.policy(s, { mode: 'selected', accountIds: [] })).status).toBe(200);
  expect(await fixture.state.read(s)).toMatchObject({
    mode: 'selected',
    selected: [],
    identityIntents: 1,
    accessIntents: 1,
    audits: 1,
  });
  expect(fixture.http.events.filter((event) => event.type === 'bulk')).toEqual([]);
});

it('rejects an actual archived owning account before any selected-policy effect', async () => {
  const s = await fixture.seed();
  await fixture.state.accountState(s, fixture.account(s), true);
  const accountBefore = await fixture.state.accountSnapshot(s, fixture.account(s));
  expect(accountBefore.archived).toBe(true);
  const before = await fixture.state.read(s);
  const response = await fixture.policy(s, { mode: 'selected', accountIds: [fixture.account(s)] });
  expect(response.status).toBe(422);
  expect(MessageBoxApiError.parse(await response.json()).error.code).toBe('VALIDATION_FAILED');
  expect(await fixture.state.read(s)).toEqual(before);
  expect(await fixture.state.accountSnapshot(s, fixture.account(s))).toEqual(accountBefore);
});
