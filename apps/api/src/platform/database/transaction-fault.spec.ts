import { Client, DatabaseError } from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { sql } from 'drizzle-orm';
import { openDatabaseFixture, requestA, bindingA } from '../../../test/fixtures/database.js';
import { CommitUnknownError } from './transaction-runner.js';
import { normalizeLocks } from './advisory-lock.adapter.js';
import type { LockKey, TransactionScope } from './transaction-scope.js';
import { sqlState } from './transaction.js';

let fixture: Awaited<ReturnType<typeof openDatabaseFixture>>;
beforeAll(async () => {
  fixture = await openDatabaseFixture('fixture_transaction');
});
afterAll(async () => {
  await fixture.close();
});

async function amount(id: string): Promise<string | undefined> {
  const result = await fixture.admin.query<{ amount: string }>(
    'SELECT amount::text FROM fixture_transaction.records WHERE tenant_id=$1 AND id=$2',
    [bindingA.tenantId, id],
  );
  return result.rows[0]?.amount;
}
async function increment(scope: TransactionScope, id: string): Promise<void> {
  await fixture.database
    .resolve(scope, bindingA)
    .execute(sql`UPDATE fixture_transaction.records SET amount=amount+1 WHERE id=${id}`);
}
async function seed(ids: readonly string[]): Promise<void> {
  for (const id of ids) {
    await fixture.admin.query(
      'INSERT INTO fixture_transaction.records(tenant_id,id) VALUES ($1,$2)',
      [bindingA.tenantId, id],
    );
  }
}

describe('real PostgreSQL transaction faults', () => {
  it('preserves the deadline error and releases session locks when discarding a checkout', async () => {
    const id = 'session-deadline';
    await seed([id]);
    const account: LockKey = {
      rank: 20,
      namespace: 'connections-account',
      tenantId: bindingA.tenantId,
      resourceId: 'fixture-deadline-account',
      mode: 'shared',
    };
    const request = { ...requestA, locks: [...requestA.locks, account] };
    const pending = Promise.withResolvers<undefined>();
    let pid: number | undefined;
    let wrote = false;

    const dispatch = fixture.runner.withSessionLocks(request, async (handle) => {
      pid = await fixture.runner.runWithSessionLocks(handle, request, async (scope) => {
        const result = await fixture.database
          .resolve(scope, bindingA)
          .execute<{ pid: number }>(sql`SELECT pg_backend_pid() AS pid`);
        return result.rows[0]?.pid;
      });
      const held = await fixture.admin.query(
        "SELECT 1 FROM pg_locks WHERE pid = $1 AND locktype = 'advisory' AND granted",
        [pid],
      );
      expect(held.rowCount).toBe(request.locks.length);
      await fixture.runner.runWithSessionLocks(
        handle,
        { ...request, timeoutMs: 500 },
        async (scope) => {
          await increment(scope, id);
          wrote = true;
          await pending.promise;
        },
      );
    });
    const failure = await dispatch
      .catch((error: unknown) => error)
      .finally(() => {
        pending.resolve(undefined);
      });

    expect(wrote).toBe(true);
    await expect
      .poll(() => fixture.admin.query('SELECT 1 FROM pg_stat_activity WHERE pid=$1', [pid]))
      .toHaveProperty('rowCount', 0);
    expect(await amount(id)).toBe('0');
    const locks = request.locks.map((key) => ({ ...key, mode: 'exclusive' as const }));
    await expect(
      fixture.runner.run({ ...request, locks, lockWait: 'nowait' }, (scope) =>
        increment(scope, id),
      ),
    ).resolves.toBeUndefined();
    expect(await amount(id)).toBe('1');
    expect(failure, String(failure)).toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
  });

  it.each([
    { rank: 20, namespace: 'connections-account' },
    { rank: 30, namespace: 'messaging-subject' },
  ] as const)(
    'fails fast on a busy $namespace and releases its acquired locks',
    async (blocked) => {
      const id = 'nowait-' + blocked.namespace;
      await seed([id]);
      const account: LockKey = {
        rank: 20,
        namespace: 'connections-account',
        tenantId: bindingA.tenantId,
        resourceId: 'fixture-account',
        mode: 'exclusive',
      };
      const subject: LockKey = {
        ...account,
        rank: 30,
        namespace: 'messaging-subject',
        resourceId: 'fixture-subject',
      };
      const request = {
        ...requestA,
        locks: [subject, { ...account, mode: 'shared' as const }, ...requestA.locks, account],
      };
      const plan = normalizeLocks(request.locks, bindingA.tenantId);
      const busyKey = plan.find((key) => key.rank === blocked.rank);
      if (!busyKey) throw new Error('Missing fixture lock');

      await fixture.admin.query('BEGIN');
      const query = vi.spyOn(Client.prototype, 'query');
      const tries = () =>
        query.mock.calls.filter(
          ([statement]: readonly unknown[]) =>
            typeof statement === 'string' &&
            statement.startsWith('SELECT pg_try_advisory_xact_lock'),
        );
      const work = vi.fn((scope: TransactionScope) => increment(scope, id));
      let waiting: Promise<PromiseSettledResult<void>[]> | undefined;
      try {
        await fixture.admin.query('SELECT pg_advisory_xact_lock($1,$2)', [
          busyKey.first,
          busyKey.second,
        ]);
        await expect(
          fixture.runner.run({ ...request, lockWait: 'nowait', dbOnlyAttempts: 3 }, work),
        ).rejects.toMatchObject({ code: 'TRANSACTION_BUSY' });
        expect(tries()).toEqual(
          plan
            .filter((key) => key.rank <= blocked.rank)
            .map((key) => [
              key.exclusive
                ? 'SELECT pg_try_advisory_xact_lock($1,$2) AS acquired'
                : 'SELECT pg_try_advisory_xact_lock_shared($1,$2) AS acquired',
              [key.first, key.second],
            ]),
        );
        expect(work).not.toHaveBeenCalled();
        expect(await amount(id)).toBe('0');
        const prefix = request.locks
          .filter((key) => key.rank < blocked.rank)
          .map((key) => ({ ...key, mode: 'exclusive' as const }));
        await fixture.runner.run({ ...request, locks: prefix, lockWait: 'nowait' }, () =>
          Promise.resolve(),
        );

        query.mockClear();
        waiting = Promise.allSettled([fixture.runner.run(request, work)]);
        await vi.waitFor(
          () => {
            expect(tries().length).toBeGreaterThan(
              plan.filter((key) => key.rank <= blocked.rank).length,
            );
          },
          { timeout: 500, interval: 5 },
        );
        expect(work).not.toHaveBeenCalled();
      } finally {
        await fixture.admin.query('ROLLBACK');
        await waiting;
        query.mockRestore();
      }
      expect(await waiting).toEqual([{ status: 'fulfilled', value: undefined }]);
      expect(work).toHaveBeenCalledTimes(1);
      expect(await amount(id)).toBe('1');
    },
  );

  it('retries only the real deadlock victim and commits each logical operation once', async () => {
    await seed(['deadlock-a', 'deadlock-b']);
    const first = Promise.withResolvers<undefined>();
    const second = Promise.withResolvers<undefined>();
    let attemptsA = 0;
    let attemptsB = 0;
    await Promise.all([
      fixture.runner.run({ ...requestA, dbOnlyAttempts: 3 }, async (scope) => {
        attemptsA += 1;
        await increment(scope, 'deadlock-a');
        if (attemptsA === 1) {
          first.resolve(undefined);
          await second.promise;
        }
        await increment(scope, 'deadlock-b');
      }),
      fixture.runner.run({ ...requestA, dbOnlyAttempts: 3 }, async (scope) => {
        attemptsB += 1;
        await increment(scope, 'deadlock-b');
        if (attemptsB === 1) {
          second.resolve(undefined);
          await first.promise;
        }
        await increment(scope, 'deadlock-a');
      }),
    ]);
    expect([attemptsA, attemptsB].sort()).toEqual([1, 2]);
    expect(await amount('deadlock-a')).toBe('2');
    expect(await amount('deadlock-b')).toBe('2');
  });

  it('exhausts exactly three serialization attempts and rolls back every staged write', async () => {
    await seed(['retry-exhausted']);
    let attempts = 0;
    let failure: unknown;
    try {
      await fixture.runner.run({ ...requestA, dbOnlyAttempts: 3 }, async (scope) => {
        attempts += 1;
        await increment(scope, 'retry-exhausted');
        await fixture.database
          .resolve(scope, bindingA)
          .execute(
            sql`DO $$ BEGIN RAISE EXCEPTION USING ERRCODE='40001', MESSAGE='synthetic serialization fault'; END $$`,
          );
      });
    } catch (error) {
      failure = error;
    }
    expect(sqlState(failure)).toBe('40001');
    expect(attempts).toBe(3);
    expect(await amount('retry-exhausted')).toBe('0');
  });

  it('recognizes a real deferred unique rejection at COMMIT as known rollback', async () => {
    let attempts = 0;
    let failure: unknown;
    try {
      await fixture.runner.run({ ...requestA, dbOnlyAttempts: 3 }, async (scope) => {
        attempts += 1;
        const db = fixture.database.resolve(scope, bindingA);
        await db.execute(
          sql`CREATE TEMP TABLE mb4020_deferred (value integer UNIQUE DEFERRABLE INITIALLY DEFERRED) ON COMMIT DROP`,
        );
        await db.execute(sql`INSERT INTO mb4020_deferred(value) VALUES (1),(1)`);
      });
    } catch (error) {
      failure = error;
    }
    expect(failure).toBeInstanceOf(DatabaseError);
    expect(failure).not.toBeInstanceOf(CommitUnknownError);
    expect(sqlState(failure)).toBe('23505');
    expect(attempts).toBe(1);
    await expect(
      fixture.runner.run(requestA, async (scope) => {
        const result = await fixture.database
          .resolve(scope, bindingA)
          .execute<{ relation: string | null }>(
            sql`SELECT to_regclass('pg_temp.mb4020_deferred')::text AS relation`,
          );
        return result.rows[0]?.relation;
      }),
    ).resolves.toBeNull();
  });

  it('keeps a committed result unknown after injected acknowledgement loss without replay', async () => {
    await seed(['unknown-commit']);
    const originalCheckout = fixture.pool.checkout.bind(fixture.pool);
    let injected = false;
    let attempts = 0;
    const checkoutSpy = vi.spyOn(fixture.pool, 'checkout').mockImplementation(async (signal) => {
      const checkout = await originalCheckout(signal);
      checkout.client.query = new Proxy(checkout.client.query, {
        apply(target, receiver, args): unknown {
          const result: unknown = Reflect.apply(target, receiver, args);
          if (args[0] !== 'COMMIT' || injected) return result;
          injected = true;
          if (!(result instanceof Promise)) throw new Error('Expected promise query');
          return result.then(() => {
            throw Object.assign(new Error('Synthetic acknowledgement loss'), {
              code: 'ECONNRESET',
            });
          });
        },
      });
      return checkout;
    });
    try {
      await expect(
        fixture.runner.run({ ...requestA, dbOnlyAttempts: 3 }, async (scope) => {
          attempts += 1;
          await increment(scope, 'unknown-commit');
        }),
      ).rejects.toBeInstanceOf(CommitUnknownError);
      expect(attempts).toBe(1);
      expect(injected).toBe(true);
      expect(await amount('unknown-commit')).toBe('1');
    } finally {
      checkoutSpy.mockRestore();
    }
    await expect(fixture.runner.run(requestA, () => Promise.resolve('recovered'))).resolves.toBe(
      'recovered',
    );
  });
});
