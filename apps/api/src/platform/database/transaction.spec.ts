import { normalizeLocks } from './advisory-lock.adapter.js';
import type { LockKey } from './transaction-scope.js';
import { PostgresTransactionRunner } from './transaction-runner.adapter.js';
import { ScopeRegistry } from './transaction.js';
import { TenantAdmissionRegistry } from './tenant-admission.js';
import { setTimeout as delay } from 'node:timers/promises';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { sql } from 'drizzle-orm';
import { openDatabaseFixture, bindingA, requestA } from '../../../test/fixtures/database.js';

describe('real PostgreSQL transaction boundary', () => {
  let fixture: Awaited<ReturnType<typeof openDatabaseFixture>>;
  beforeAll(async () => {
    fixture = await openDatabaseFixture('fixture_transaction');
  });
  afterAll(async () => {
    await fixture.close();
  });

  it('rejects a structurally forged admission before any checkout or work', async () => {
    const checkout = vi.spyOn(fixture.pool, 'checkout');
    const work = vi.fn(() => Promise.resolve());
    try {
      await expect(
        fixture.runner.run({ ...requestA, admission: { ...bindingA } }, work),
      ).rejects.toThrow();
      expect(checkout).not.toHaveBeenCalled();
      expect(work).not.toHaveBeenCalled();
    } finally {
      checkout.mockRestore();
    }
  });

  it('rejects unavailable owner registration before checkout', async () => {
    const runner = new PostgresTransactionRunner(
      fixture.pool,
      new ScopeRegistry(),
      new TenantAdmissionRegistry(),
    );
    const checkout = vi.spyOn(fixture.pool, 'checkout');
    try {
      await expect(runner.run(requestA, () => Promise.resolve())).rejects.toThrow();
      expect(checkout).not.toHaveBeenCalled();
    } finally {
      checkout.mockRestore();
    }
  });

  it('commits two owning writes on one backend and rejects the expired scope', async () => {
    const result = await fixture.runner.run(requestA, async (scope) => {
      const db = fixture.database.resolve(scope, bindingA);
      const first = await db.execute<{ pid: number }>(sql`SELECT pg_backend_pid() AS pid`);
      await db.execute(
        sql`INSERT INTO fixture_transaction.records(tenant_id,id) VALUES (${bindingA.tenantId},'committed-first')`,
      );
      await db.execute(
        sql`INSERT INTO fixture_transaction.records(tenant_id,id) VALUES (${bindingA.tenantId},'committed-second')`,
      );
      const second = await fixture.database
        .resolve(scope, bindingA)
        .execute<{ pid: number }>(sql`SELECT pg_backend_pid() AS pid`);
      return { sameBackend: first.rows[0]?.pid === second.rows[0]?.pid, scope };
    });
    const count = await fixture.admin.query<{ count: string }>(
      "SELECT count(*) FROM fixture_transaction.records WHERE id LIKE 'committed-%'",
    );
    expect(result.sameBackend).toBe(true);
    expect(count.rows[0]?.count).toBe('2');
    expect(() => fixture.database.resolve(result.scope, bindingA)).toThrow();
  });

  it('rolls back the first write when the second write violates a constraint', async () => {
    await expect(
      fixture.runner.run(requestA, async (scope) => {
        const db = fixture.database.resolve(scope, bindingA);
        await db.execute(
          sql`INSERT INTO fixture_transaction.records(tenant_id,id) VALUES (${bindingA.tenantId},'rollback-key')`,
        );
        await db.execute(
          sql`INSERT INTO fixture_transaction.records(tenant_id,id) VALUES (${bindingA.tenantId},'rollback-key')`,
        );
      }),
    ).rejects.toThrow();
    const count = await fixture.admin.query<{ count: string }>(
      "SELECT count(*) FROM fixture_transaction.records WHERE id='rollback-key'",
    );
    expect(count.rows[0]?.count).toBe('0');
  });

  it('does not report success when a swallowed SQL error makes COMMIT roll back', async () => {
    await expect(
      fixture.runner.run(requestA, async (scope) => {
        const db = fixture.database.resolve(scope, bindingA);
        await db.execute(
          sql`INSERT INTO fixture_transaction.records(tenant_id,id) VALUES (${bindingA.tenantId},'swallowed-failure')`,
        );
        try {
          await db.execute(
            sql`INSERT INTO fixture_transaction.records(tenant_id,id) VALUES (${bindingA.tenantId},'swallowed-failure')`,
          );
        } catch {
          // Simulate a caller swallowing a statement error while its transaction is aborted.
        }
        return 'must-not-publish';
      }),
    ).rejects.toThrow();
    const count = await fixture.admin.query<{ count: string }>(
      "SELECT count(*) FROM fixture_transaction.records WHERE id='swallowed-failure'",
    );
    expect(count.rows[0]?.count).toBe('0');
  });

  it('rejects a copied scope and a retained lazy query after commit', async () => {
    const query = await fixture.runner.run(requestA, async (scope) => {
      expect(() => fixture.database.resolve({ ...scope }, bindingA)).toThrow();
      const saved = fixture.database.resolve(scope, bindingA);
      await saved.execute(sql`SELECT 1`);
      return () => saved.execute(sql`SELECT 1`);
    });
    await expect(query()).rejects.toThrow();
  });

  it('contains an optional savepoint constraint failure without losing the outer write', async () => {
    const result = await fixture.runner.run(requestA, async (scope) => {
      const db = fixture.database.resolve(scope, bindingA);
      await db.execute(
        sql`INSERT INTO fixture_transaction.records(tenant_id,id) VALUES (${bindingA.tenantId},'savepoint-outer')`,
      );
      return fixture.runner.withSavepoint(scope, async (child) => {
        await fixture.database
          .resolve(child, bindingA)
          .execute(
            sql`INSERT INTO fixture_transaction.records(tenant_id,id) VALUES (${bindingA.tenantId},'savepoint-outer')`,
          );
      });
    });
    expect(result.status).toBe('rolled_back');
    const count = await fixture.admin.query<{ count: string }>(
      "SELECT count(*) FROM fixture_transaction.records WHERE id='savepoint-outer'",
    );
    expect(count.rows[0]?.count).toBe('1');
  });
  it('keeps revoke outside a shared authority transaction until its known commit', async () => {
    const entered = Promise.withResolvers<undefined>();
    const release = Promise.withResolvers<undefined>();
    let revoked = false;
    const reader = fixture.runner.run(requestA, async () => {
      entered.resolve(undefined);
      await release.promise;
    });
    await entered.promise;
    const revoker = fixture.runner.run(
      { ...requestA, locks: requestA.locks.map((key) => ({ ...key, mode: 'exclusive' })) },
      () => {
        revoked = true;
        return Promise.resolve();
      },
    );
    await delay(30);
    expect(revoked).toBe(false);
    release.resolve(undefined);
    await reader;
    await revoker;
    expect(revoked).toBe(true);
  });

  it('keeps a new reader outside an exclusive revoke transaction', async () => {
    const entered = Promise.withResolvers<undefined>();
    const release = Promise.withResolvers<undefined>();
    let read = false;
    const revoker = fixture.runner.run(
      { ...requestA, locks: requestA.locks.map((key) => ({ ...key, mode: 'exclusive' })) },
      async () => {
        entered.resolve(undefined);
        await release.promise;
      },
    );
    await entered.promise;
    const reader = fixture.runner.run(requestA, () => {
      read = true;
      return Promise.resolve();
    });
    await delay(30);
    expect(read).toBe(false);
    release.resolve(undefined);
    await revoker;
    await reader;
    expect(read).toBe(true);
  });

  it('holds dispatch locks across a committed short transaction without an open transaction', async () => {
    const entered = Promise.withResolvers<undefined>();
    const release = Promise.withResolvers<undefined>();
    let revoked = false;
    const dispatch = fixture.runner.withSessionLocks(requestA, async (handle) => {
      const pid = await fixture.runner.runWithSessionLocks(handle, requestA, async (scope) => {
        const result = await fixture.database
          .resolve(scope, bindingA)
          .execute<{ pid: number }>(sql`SELECT pg_backend_pid() AS pid`);
        return result.rows[0]?.pid;
      });
      const activity = await fixture.admin.query<{ state: string }>(
        'SELECT state FROM pg_stat_activity WHERE pid=$1',
        [pid],
      );
      expect(activity.rows[0]?.state).toBe('idle');
      entered.resolve(undefined);
      await release.promise;
      fixture.runner.assertSessionActive(handle);
    });
    await entered.promise;
    const revoker = fixture.runner.run(
      { ...requestA, locks: requestA.locks.map((key) => ({ ...key, mode: 'exclusive' })) },
      () => {
        revoked = true;
        return Promise.resolve();
      },
    );
    await delay(30);
    expect(revoked).toBe(false);
    release.resolve(undefined);
    await dispatch;
    await revoker;
    expect(revoked).toBe(true);
  });

  it('releases earlier session locks when a later lock acquisition times out', async () => {
    const later: LockKey = {
      rank: 20,
      namespace: 'fixture-partial',
      tenantId: bindingA.tenantId,
      resourceId: 'blocked',
      mode: 'exclusive',
    };
    const request = { ...requestA, locks: [...requestA.locks, later] };
    const entered = Promise.withResolvers<undefined>();
    const release = Promise.withResolvers<undefined>();
    const blocker = fixture.runner.run(request, async () => {
      entered.resolve(undefined);
      await release.promise;
    });
    await entered.promise;
    const publish = vi.fn(() => Promise.resolve());
    try {
      await expect(
        fixture.runner.withSessionLocks({ ...request, timeoutMs: 100 }, publish),
      ).rejects.toThrow();
      expect(publish).not.toHaveBeenCalled();
      const first = normalizeLocks(request.locks, bindingA.tenantId)[0];
      if (!first) throw new Error('Missing fixture lock');
      let holders = '';
      for (let attempt = 0; attempt < 20; attempt += 1) {
        const locks = await fixture.admin.query<{ count: string }>(
          "SELECT count(*) FROM pg_locks WHERE locktype='advisory' AND classid=$1::oid AND objid=$2::oid AND objsubid=2 AND granted",
          [first.first >>> 0, first.second >>> 0],
        );
        holders = locks.rows[0]?.count ?? '';
        if (holders === '1') break;
        await delay(10);
      }
      expect(holders).toBe('1');
    } finally {
      release.resolve(undefined);
      await blocker;
    }
    await expect(
      fixture.runner.withSessionLocks(request, () => Promise.resolve('recovered')),
    ).resolves.toBe('recovered');
  });

  it('invalidates a released session handle permanently', async () => {
    const handle = await fixture.runner.withSessionLocks(requestA, async (current) => {
      await fixture.runner.runWithSessionLocks(current, requestA, () => Promise.resolve(undefined));
      return current;
    });
    expect(() => {
      fixture.runner.assertSessionActive(handle);
    }).toThrow();
    await expect(
      fixture.runner.runWithSessionLocks(handle, requestA, () => Promise.resolve('invalid')),
    ).rejects.toThrow();
  });
});
