import { readAcrossRegistryRestart } from '../fixtures/provider-accounts-process.js';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import {
  openProviderAccountsFixture,
  type ProviderAccountsFixture,
} from '../fixtures/provider-accounts.js';

let fixture: ProviderAccountsFixture;
beforeAll(async () => {
  fixture = await openProviderAccountsFixture();
});
afterAll(async () => {
  expect(await fixture.close()).toEqual({ accounts: 0, intents: 0 });
});

it('R01 creates a genuine own unbound account with independent canonical zero counters', async () => {
  const s = await fixture.seed();
  const account = await fixture.create(s);
  expect(await fixture.read(s, account.id)).toEqual(account);
  expect(account).toMatchObject({
    tenantId: s.tenantId,
    provider: 'telegram',
    enabled: true,
    archived: false,
    configVersion: 0,
    accountGeneration: 0,
    nativeBinding: null,
    nativeConnected: null,
  });
  expect(Object.isFrozen(account)).toBe(true);
});
it('R02 denies foreign and unknown IDs uniformly while the other tenant remains readable', async () => {
  const a = await fixture.seed();
  const b = await fixture.seed();
  const accountA = await fixture.create(a);
  const accountB = await fixture.create(b);
  expect(await fixture.read(a, accountB.id)).toBeNull();
  expect(await fixture.read(a, randomUUID())).toBeNull();
  expect(await fixture.read(b, accountA.id)).toBeNull();
  expect((await fixture.read(b, accountB.id))?.id).toBe(accountB.id);
  const manager = await fixture.seed('manager');
  await expect(fixture.create(manager)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  expect(await fixture.counts(manager)).toEqual({ accounts: 0, intents: 0 });
});
it('R03 commits one complete state for two real saves with the same config version', async () => {
  const s = await fixture.seed();
  const account = await fixture.create(s);
  const results = await Promise.allSettled([
    fixture.change(s, account.id, { kind: 'rename', name: 'First', expectedVersion: 0 }),
    fixture.change(s, account.id, { kind: 'rename', name: 'Second', expectedVersion: 0 }),
  ]);
  expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
  const failed = results.find((result) => result.status === 'rejected');
  expect(failed).toMatchObject({ status: 'rejected', reason: { code: 'CONFIG_CONFLICT' } });
  const current = await fixture.read(s, account.id);
  expect(['First', 'Second']).toContain(current?.name);
  expect(current).toMatchObject({ configVersion: 1, accountGeneration: 0 });
});
it('R04 rename preserves exact native IDs and observed state while changing only config', async () => {
  const s = await fixture.seed();
  const account = await fixture.create(s);
  await fixture.bindSyntheticNative(s, account.id);
  const before = await fixture.read(s, account.id);
  const changed = await fixture.change(s, account.id, {
    kind: 'rename',
    name: 'Renamed',
    expectedVersion: 0,
  });
  expect(changed.account.nativeBinding).toEqual(before?.nativeBinding);
  expect(changed.account).toMatchObject({
    id: account.id,
    tenantId: s.tenantId,
    provider: 'telegram',
    configVersion: 1,
    accountGeneration: 0,
    nativeConnected: true,
  });
  expect(changed.account.nativeBinding?.nativeAccountId).toBe('-009007199254740993');
});
it('R05 disable atomically persists a generation-bound pending stop without a remote ACK', async () => {
  const s = await fixture.seed();
  const account = await fixture.create(s);
  await fixture.bindSyntheticNative(s, account.id);
  const before = await fixture.read(s, account.id);
  expect(before).toMatchObject({ nativeConnected: true, resourceRevision: 1 });
  const changed = await fixture.change(s, account.id, {
    kind: 'set_enabled',
    enabled: false,
    expectedVersion: 0,
  });
  expect(changed.account).toMatchObject({
    enabled: false,
    accountGeneration: 1,
    configVersion: 1,
    resourceRevision: 2,
    nativeConnected: null,
  });
  expect(changed.account.nativeBinding).toEqual(before?.nativeBinding);
  expect(await fixture.read(s, account.id)).toEqual(changed.account);
  const pending = await fixture.stops(s, account.id);
  expect(pending).toHaveLength(1);
  expect(pending[0]).toMatchObject({
    accountId: account.id,
    accountGeneration: 1,
    state: 'pending',
    reason: 'disable',
  });
  expect(pending[0]?.nativeBinding).toEqual(changed.account.nativeBinding);
});
it('R06 archive and authorized repeat preserve the owning record and a single stop intent', async () => {
  const s = await fixture.seed();
  const account = await fixture.create(s);
  await fixture.bindSyntheticNative(s, account.id);
  const archived = await fixture.change(s, account.id, { kind: 'archive', expectedVersion: 0 });
  const repeated = await fixture.change(s, account.id, { kind: 'archive', expectedVersion: 0 });
  expect(archived.account).toMatchObject({
    archived: true,
    enabled: false,
    configVersion: 1,
    accountGeneration: 1,
  });
  expect(repeated).toMatchObject({ changed: false, stopReason: null, account: archived.account });
  expect(await fixture.counts(s)).toEqual({ accounts: 1, intents: 1 });
  expect((await fixture.read(s, account.id))?.nativeBinding).toEqual(
    archived.account.nativeBinding,
  );
});
it('R07 enable and a newer disable retain the older generation stop independently', async () => {
  const s = await fixture.seed();
  const account = await fixture.create(s);
  await fixture.change(s, account.id, { kind: 'set_enabled', enabled: false, expectedVersion: 0 });
  await fixture.change(s, account.id, { kind: 'set_enabled', enabled: true, expectedVersion: 1 });
  await fixture.change(s, account.id, { kind: 'set_enabled', enabled: false, expectedVersion: 2 });
  const pending = await fixture.stops(s, account.id);
  expect(pending.map((intent) => intent.accountGeneration)).toEqual([1, 3]);
  expect(pending.map((intent) => intent.state)).toEqual(['pending', 'pending']);
  expect(await fixture.read(s, account.id)).toMatchObject({
    configVersion: 3,
    accountGeneration: 3,
  });
});
it('R08 a real same-transaction SQL fault rolls back account and stop writes before stable retry', async () => {
  const s = await fixture.seed();
  const account = await fixture.create(s);
  await expect(fixture.failAfterChange(s, account.id)).rejects.toThrow();
  expect(await fixture.read(s, account.id)).toEqual(account);
  expect(await fixture.counts(s)).toEqual({ accounts: 1, intents: 0 });
  await fixture.change(s, account.id, { kind: 'set_enabled', enabled: false, expectedVersion: 0 });
  expect(await fixture.counts(s)).toEqual({ accounts: 1, intents: 1 });
});
it('R09 actual revoke-first denies writes and mutation-first holds its fence until formed result', async () => {
  const a = await fixture.seed();
  const accountA = await fixture.create(a);
  await fixture.revoke(await fixture.controller(a));
  await expect(
    fixture.change(a, accountA.id, { kind: 'rename', name: 'Denied', expectedVersion: 0 }),
  ).rejects.toMatchObject({ code: 'SESSION_UNAVAILABLE' });
  expect(await fixture.counts(a)).toEqual({ accounts: 1, intents: 0 });
  const b = await fixture.seed();
  const accountB = await fixture.create(b);
  const controller = await fixture.controller(b);
  const ready = Promise.withResolvers<undefined>();
  const release = Promise.withResolvers<undefined>();
  const writing = fixture.run(
    b,
    accountB.id,
    async (scope, proof) => {
      const result = await fixture.facade.change(scope, proof, accountB.id, {
        kind: 'rename',
        name: 'Before revoke',
        expectedVersion: 0,
      });
      ready.resolve(undefined);
      await release.promise;
      return result;
    },
    { mode: 'exclusive' },
  );
  await ready.promise;
  let revoked = false;
  const revoking = fixture.revoke(controller).then(() => {
    revoked = true;
  });
  try {
    await fixture.waitForExclusiveAttempt();
    expect(revoked).toBe(false);
  } finally {
    release.resolve(undefined);
  }
  expect((await writing).account.name).toBe('Before revoke');
  await revoking;
  await expect(fixture.read(b, accountB.id)).rejects.toMatchObject({ code: 'SESSION_UNAVAILABLE' });
});
it('R10 rejects closed copied and wrong-account scopes instead of using their fields as authority', async () => {
  const s = await fixture.seed();
  const account = await fixture.create(s);
  const closed = await fixture.run(s, account.id, (scope) => Promise.resolve(scope));
  await expect(fixture.facade.findCurrent(closed, account.id)).rejects.toMatchObject({
    code: 'DEPENDENCY_UNAVAILABLE',
  });
  await fixture.run(s, account.id, async (scope) => {
    await expect(fixture.facade.findCurrent({ ...scope }, account.id)).rejects.toMatchObject({
      code: 'DEPENDENCY_UNAVAILABLE',
    });
  });
  await expect(
    fixture.run(s, randomUUID(), (scope) => fixture.facade.findCurrent(scope, account.id)),
  ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
  await expect(
    fixture.run(s, account.id, (scope) => fixture.facade.findCurrent(scope, account.id), {
      withAccount: false,
    }),
  ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
});
it('R11 real runtime RLS hides foreign rows and preserves immutable native-binding privileges', async () => {
  const a = await fixture.seed();
  const b = await fixture.seed();
  const accountA = await fixture.create(a);
  const accountB = await fixture.create(b);
  await fixture.run(a, accountA.id, async (scope) => {
    const services = fixture.access.services;
    const binding = services.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: a.tenantId,
      resourceId: a.tenantId,
      mode: 'shared',
    });
    const rows = await services.database
      .resolve(scope, binding)
      .execute(sql`SELECT id FROM connections.accounts WHERE id=${accountB.id}::uuid`);
    expect(rows.rows).toHaveLength(0);
  });
  const privileges = await fixture.access.database.admin.query<{
    native: boolean;
    remove: boolean;
    forced: boolean;
  }>(
    "SELECT has_column_privilege('mb4_runtime','connections.accounts','native_binding','UPDATE') AS native,has_table_privilege('mb4_runtime','connections.accounts','DELETE') AS remove,c.relforcerowsecurity AS forced FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='connections' AND c.relname='accounts'",
  );
  expect(privileges.rows[0]).toEqual({ native: false, remove: false, forced: true });
});

it('R12 two distinct compiled registry processes recover the same committed account and pending stop', async () => {
  const s = await fixture.seed();
  const account = await fixture.create(s);
  await fixture.change(s, account.id, { kind: 'set_enabled', enabled: false, expectedVersion: 0 });
  const observed = await readAcrossRegistryRestart(fixture, s, account.id);
  expect(observed.first.pid).not.toBe(observed.second.pid);
  expect(observed.first.database).toBe('mb4_synthetic_verify');
  expect(observed.second.database).toBe(observed.first.database);
  expect(observed.first.account).toEqual({
    id: account.id,
    configVersion: 1,
    accountGeneration: 1,
    enabled: false,
    archived: false,
  });
  expect(observed.second.account).toEqual(observed.first.account);
  expect(observed.first.pending).toHaveLength(1);
  expect(observed.first.pending[0]).toMatchObject({
    accountId: account.id,
    accountGeneration: 1,
    reason: 'disable',
    state: 'pending',
  });
  expect(observed.second.pending).toEqual(observed.first.pending);
  expect(observed.exits).toEqual([
    { pid: observed.first.pid, code: 0, signal: null, stopRequested: true, forced: false },
    { pid: observed.second.pid, code: 0, signal: null, stopRequested: true, forced: false },
  ]);
}, 20_000);
