import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { sqlState } from '#platform/database/transaction';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  bindingA,
  bindingB,
  openDatabaseFixture,
  requestA,
  requestB,
  tenantA,
  tenantB,
  type DatabaseFixture,
} from '../fixtures/database.js';
import {
  maxCommunityChildren,
  type CommunityChild,
  type CommunityRootBinding,
  type CommunitySnapshot,
} from '../../src/modules/media/domain/communities.js';
import { PostgresCommunitySnapshots } from '../../src/modules/media/infrastructure/communities-adapter.js';
import { communitySnapshots } from '../../src/modules/media/infrastructure/persistence/communities.table.js';

let fixture: DatabaseFixture;
let snapshots: PostgresCommunitySnapshots;
let closeFixture: DatabaseFixture['close'] = () => Promise.resolve();
beforeAll(async () => {
  fixture = await openDatabaseFixture('generated');
  closeFixture = fixture.close;
  snapshots = new PostgresCommunitySnapshots(fixture.database, fixture.runner);
  const { rows } = await fixture.admin.query<{ enabled: boolean; forced: boolean }>(
    "select relrowsecurity as enabled, relforcerowsecurity as forced from pg_class where oid = 'media.community_snapshots'::regclass",
  );
  expect(rows).toEqual([{ enabled: true, forced: true }]);
});
afterAll(() => closeFixture());

function root(): CommunityRootBinding {
  return {
    account: {
      tenantId: tenantA,
      accountId: randomUUID(),
      provider: 'whatsapp',
      accountGeneration: 0,
      configVersion: 0,
      resourceRevision: 1,
    },
    rootId: 'fixture:' + randomUUID(),
    rootRevision: 0,
  };
}

function tree(target: CommunityRootBinding, generation: number, title: string): CommunitySnapshot {
  return {
    root: target,
    generation,
    title,
    children: [{ id: 'child:' + title, title, kind: 'group' }],
  };
}

function withAccount<T>(
  target: CommunityRootBinding,
  work: (scope: TransactionScope) => Promise<T>,
) {
  const { tenantId, accountId } = target.account;
  const base = tenantId === tenantA ? requestA : requestB;
  return fixture.runner.run(
    {
      ...base,
      locks: [
        ...base.locks,
        {
          rank: 20,
          namespace: 'connections-account',
          tenantId,
          resourceId: accountId,
          mode: 'shared',
        },
      ],
    },
    work,
  );
}

function latest(target: CommunityRootBinding) {
  return withAccount(target, (scope) => snapshots.latest(scope, target));
}

function publish(snapshot: CommunitySnapshot, expectedGeneration: number) {
  return withAccount(snapshot.root, (scope) =>
    snapshots.publish(scope, { expectedGeneration, snapshot }),
  );
}

it('compares all revisions at one storage identity and preserves the ordered bounded tree', async () => {
  const before = root();
  const empty = { ...tree(before, 1, 'empty'), children: [] };
  expect(await publish(empty, 0)).toBe(true);
  expect(await latest(before)).toEqual(empty);

  const max = Number.MAX_SAFE_INTEGER;
  const after = {
    ...before,
    rootRevision: max,
    account: {
      ...before.account,
      accountGeneration: max,
      configVersion: max,
      resourceRevision: max,
    },
  };
  const children = Array.from({ length: maxCommunityChildren }, (_, index): CommunityChild => ({
    id: 'opaque:' + index.toString(),
    title: null,
    kind: 'channel',
  }));
  const bounded = { ...tree(after, 2, 'current'), title: null, children };
  expect(await publish(bounded, 1)).toBe(true);
  expect(await latest(before)).toEqual(bounded);
});

it('keeps missing, duplicate and stale compare outcomes distinct', async () => {
  const target = root();
  const first = tree(target, 1, 'first');
  const next = tree(target, 2, 'next');
  expect(await publish(next, 1)).toBe(false);
  expect(await latest(target)).toBeNull();
  expect(await publish(first, 0)).toBe(true);
  expect(await publish(tree(target, 1, 'replay'), 0)).toBe(false);
  expect(await publish(next, 1)).toBe(true);
  expect(await publish(tree(target, 2, 'stale'), 1)).toBe(false);
  expect(await latest(target)).toEqual(next);
});

it.each([0, 1])(
  'allows one whole tree to win a concurrent CAS at generation %i',
  async (expected) => {
    const target = root();
    if (expected === 1) expect(await publish(tree(target, 1, 'baseline'), 0)).toBe(true);

    const left = tree(target, expected + 1, 'left');
    const right = tree(target, expected + 1, 'right');
    const readLeft = Promise.withResolvers<undefined>();
    const readRight = Promise.withResolvers<undefined>();
    const contender = (
      snapshot: CommunitySnapshot,
      read: ReturnType<typeof Promise.withResolvers<undefined>>,
      peer: Promise<undefined>,
    ) =>
      withAccount(target, async (scope) => {
        const previous = await snapshots.latest(scope, target);
        read.resolve(undefined);
        await peer;
        expect(previous?.generation ?? 0).toBe(expected);
        return snapshots.publish(scope, { expectedGeneration: expected, snapshot });
      });

    const outcomes = await Promise.all([
      contender(left, readLeft, readRight.promise),
      contender(right, readRight, readLeft.promise),
    ]);
    expect(outcomes.filter(Boolean)).toHaveLength(1);
    expect(await latest(target)).toEqual(outcomes[0] ? left : right);
  },
);

it.each([0, 1])(
  'rolls back a publication from generation %i with the caller transaction',
  async (expected) => {
    const target = root();
    const baseline = expected === 0 ? null : tree(target, 1, 'baseline');
    if (baseline) expect(await publish(baseline, 0)).toBe(true);
    const next = tree(target, expected + 1, 'uncommitted');

    await expect(
      withAccount(target, async (scope) => {
        expect(
          await snapshots.publish(scope, { expectedGeneration: expected, snapshot: next }),
        ).toBe(true);
        expect(await snapshots.latest(scope, target)).toEqual(next);
        throw new Error('forced rollback');
      }),
    ).rejects.toThrow('forced rollback');
    expect(await latest(target)).toEqual(baseline);
    expect(await publish(next, expected)).toBe(true);
  },
);

it('isolates identical external IDs by tenant and account', async () => {
  const target = root();
  const anotherAccount = { ...target, account: { ...target.account, accountId: randomUUID() } };
  const anotherTenant = { ...target, account: { ...target.account, tenantId: tenantB } };
  const anotherRoot = { ...target, rootId: target.rootId + ':other' };
  const rows = [
    tree(target, 1, 'tenant-a'),
    tree(anotherAccount, 1, 'account-b'),
    tree(anotherTenant, 1, 'tenant-b'),
    tree(anotherRoot, 1, 'root-b'),
  ];
  const inserted = await Promise.all(rows.map((snapshot) => publish(snapshot, 0)));

  expect(inserted).toEqual([true, true, true, true]);
  expect(await Promise.all(rows.map((snapshot) => latest(snapshot.root)))).toEqual(rows);
});

it('requires the live tenant and exact shared account fence', async () => {
  const target = root();
  const anotherAccount = { ...target, account: { ...target.account, accountId: randomUUID() } };
  const anotherTenant = { ...target, account: { ...target.account, tenantId: tenantB } };
  const closed = await withAccount(target, (scope) => Promise.resolve(scope));

  await expect(snapshots.latest(closed, target)).rejects.toBeInstanceOf(DatabaseUnavailableError);
  await expect(
    fixture.runner.run(requestA, (scope) => snapshots.latest(scope, target)),
  ).rejects.toBeInstanceOf(DatabaseUnavailableError);
  await expect(
    withAccount(anotherAccount, (scope) => snapshots.latest(scope, target)),
  ).rejects.toBeInstanceOf(DatabaseUnavailableError);
  await expect(
    withAccount(target, (scope) =>
      snapshots.publish(scope, {
        expectedGeneration: 0,
        snapshot: tree(anotherTenant, 1, 'foreign'),
      }),
    ),
  ).rejects.toBeInstanceOf(DatabaseUnavailableError);
  expect(await latest(anotherTenant)).toBeNull();
});

it('applies database RLS to foreign reads, updates and inserts by the runtime role', async () => {
  const target = root();
  const original = tree(target, 1, 'original');
  expect(await publish(original, 0)).toBe(true);
  const foreign = eq(communitySnapshots.tenantId, tenantA);

  await fixture.runner.run(requestB, async (scope) => {
    const database = fixture.database.resolve(scope, bindingB);
    expect(await database.select().from(communitySnapshots).where(foreign)).toEqual([]);
    expect(
      await database
        .update(communitySnapshots)
        .set({ title: 'foreign' })
        .where(foreign)
        .returning(),
    ).toEqual([]);
  });
  const injectForeign = fixture.runner.run(requestB, async (scope) =>
    fixture.database
      .resolve(scope, bindingB)
      .insert(communitySnapshots)
      .values({
        ...target.account,
        id: randomUUID(),
        rootId: target.rootId + ':forged',
        rootRevision: 0,
        generation: 1,
        children: [],
      }),
  );

  expect(await injectForeign.catch(sqlState)).toBe('42501');
  expect(await latest(target)).toEqual(original);
});

it.each([
  ['messagebox.tenant_id', ''],
  ['messagebox.control_purpose', 'synthetic-control'],
])('hides snapshots when the runtime setting %s blocks tenant access', async (key, value) => {
  const target = root();
  expect(await publish(tree(target, 1, 'prior'), 0)).toBe(true);

  await fixture.runner.run(requestA, async (scope) => {
    const database = fixture.database.resolve(scope, bindingA);
    await database.execute(sql`select set_config(${key}, ${value}, true)`);
    expect(await database.select().from(communitySnapshots)).toEqual([]);
  });
});

it('rejects a generation overflow and preserves a persisted maximum generation', async () => {
  const target = root();
  const max = Number.MAX_SAFE_INTEGER;
  const full = tree(target, max, 'maximum');
  await fixture.runner.run(requestA, async (scope) => {
    await fixture.database
      .resolve(scope, bindingA)
      .insert(communitySnapshots)
      .values({
        ...target.account,
        id: randomUUID(),
        rootId: target.rootId,
        rootRevision: target.rootRevision,
        generation: max,
        title: full.title,
        children: full.children,
      });
  });

  await expect(publish(tree(target, max + 1, 'overflow'), max)).rejects.toBeInstanceOf(
    DatabaseUnavailableError,
  );
  expect(await latest(target)).toEqual(full);
});

it('rejects duplicate or self links before replacing the complete tree', async () => {
  const target = root();
  const prior = tree(target, 1, 'prior');
  const next = tree(target, 2, 'next');
  expect(await publish(prior, 0)).toBe(true);

  await expect(
    publish({ ...next, children: [...next.children, ...next.children] }, 1),
  ).rejects.toBeInstanceOf(DatabaseUnavailableError);
  await expect(
    publish({ ...next, children: [{ id: target.rootId, title: null, kind: 'group' }] }, 1),
  ).rejects.toBeInstanceOf(DatabaseUnavailableError);
  expect(await latest(target)).toEqual(prior);
});
