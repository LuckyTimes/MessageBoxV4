import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { sql } from 'drizzle-orm';
import { AppConfig } from '#platform/config/app-config';
import {
  openDatabaseFixture,
  bindingA,
  bindingB,
  requestA,
  requestB,
} from '../../../test/fixtures/database.js';
import { boundedRead } from './control-operation.adapter.js';
import { executeControlWrite } from './control-write.transaction.js';
import { DatabaseRuntime } from './database.module.js';

interface ScalarRow {
  id: string;
  amount: string;
  stamp: string;
  payload: unknown;
}
async function preparedScalars(runtime: DatabaseRuntime): Promise<ScalarRow[]> {
  const checkout = await runtime.pool.checkout(new AbortController().signal);
  try {
    await runtime.pool.verify(checkout);
    await checkout.client.query('BEGIN READ ONLY');
    await checkout.client.query("SELECT set_config('messagebox.tenant_id',$1,true)", [
      bindingA.tenantId,
    ]);
    const result = await checkout.client.query<ScalarRow>({
      name: 'mb4020_scalar_roundtrip',
      text: 'SELECT id::uuid,amount,stamp,payload FROM fixture_lifecycle.records ORDER BY stamp',
    });
    await checkout.client.query('COMMIT');
    return result.rows;
  } finally {
    await runtime.pool.release(checkout);
  }
}

describe('real pool lifecycle and readiness', () => {
  let fixture: Awaited<ReturnType<typeof openDatabaseFixture>>;
  beforeAll(async () => {
    fixture = await openDatabaseFixture('fixture_lifecycle');
  });
  afterAll(async () => {
    await fixture.close();
  });

  it('rolls back only unfinished control transactions on a reused connection', async () => {
    const initial = await fixture.pool.checkout(new AbortController().signal);
    const client = initial.client;
    await fixture.pool.release(initial);
    const notice = vi.fn();
    client.on('notice', notice);
    try {
      await boundedRead(fixture.pool, undefined, () => Promise.resolve([]));
      await executeControlWrite(fixture.pool, 1000, undefined, () => Promise.resolve());
      await expect(
        executeControlWrite(fixture.pool, 1000, undefined, () =>
          Promise.reject(new Error('interrupted operation')),
        ),
      ).rejects.toThrow();

      expect(client.getTransactionStatus()).toBe('I');
      expect(notice).not.toHaveBeenCalled();
    } finally {
      client.removeListener('notice', notice);
    }
  });

  it('reuses one physical connection A then B without tenant context leakage', async () => {
    const first = await fixture.runner.run(requestA, async (scope) =>
      fixture.database
        .resolve(scope, bindingA)
        .execute<{ pid: number; tenant: string }>(
          sql`SELECT pg_backend_pid() AS pid, current_setting('messagebox.tenant_id') AS tenant`,
        ),
    );
    const second = await fixture.runner.run(requestB, async (scope) =>
      fixture.database
        .resolve(scope, bindingB)
        .execute<{ pid: number; tenant: string }>(
          sql`SELECT pg_backend_pid() AS pid, current_setting('messagebox.tenant_id') AS tenant`,
        ),
    );
    expect(first.rows[0]?.pid).toBe(second.rows[0]?.pid);
    expect(first.rows[0]?.tenant).toBe(bindingA.tenantId);
    expect(second.rows[0]?.tenant).toBe(bindingB.tenantId);
  });

  it('bounds an uncooperative callback and closes its escaped scope', async () => {
    const start = performance.now();
    await expect(
      fixture.runner.run(
        { ...requestA, timeoutMs: 40 },
        async () => new Promise<never>(() => undefined),
      ),
    ).rejects.toThrow();
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it('reports actual DB readiness and turns unavailable before shutdown', async () => {
    const runtime = new DatabaseRuntime(
      new AppConfig({
        NODE_ENV: 'test',
        DATABASE_URL: fixture.runtimeUrl,
        PORT: 3000,
        CORS_ORIGINS: '',
      }),
    );
    expect(await runtime.check()).toBe(true);
    await runtime.onApplicationShutdown();
    expect(await runtime.check()).toBe(false);
  });

  it('does not recycle an unsafe privileged role into the runtime pool', async () => {
    const unsafe = new DatabaseRuntime(
      new AppConfig({
        NODE_ENV: 'test',
        DATABASE_URL:
          'postgres://mb4_fixture_admin:mb4_fixture_admin_only@127.0.0.1:15433/mb4_synthetic_verify',
        PORT: 3000,
        CORS_ORIGINS: '',
      }),
    );
    expect(await unsafe.check()).toBe(false);
    await unsafe.onApplicationShutdown();
  });
  it('bounds a saturated real pool probe and recovers after its own checkouts return', async () => {
    const runtime = new DatabaseRuntime(
      new AppConfig({
        NODE_ENV: 'test',
        DATABASE_URL: fixture.runtimeUrl,
        PORT: 3000,
        CORS_ORIGINS: '',
      }),
    );
    const held = await Promise.all(
      Array.from({ length: 16 }, () => runtime.pool.checkout(new AbortController().signal)),
    );
    const started = performance.now();
    expect(await runtime.check()).toBe(false);
    expect(performance.now() - started).toBeLessThan(1500);
    await Promise.all(held.map((checkout) => runtime.pool.release(checkout)));
    expect(await runtime.check()).toBe(true);
    await runtime.onApplicationShutdown();
  });

  it('serves concurrent readiness probes without leaking checkouts', async () => {
    const runtime = new DatabaseRuntime(
      new AppConfig({
        NODE_ENV: 'test',
        DATABASE_URL: fixture.runtimeUrl,
        PORT: 3000,
        CORS_ORIGINS: '',
      }),
    );
    const probes = await Promise.all(Array.from({ length: 24 }, () => runtime.check()));
    expect(probes).toEqual(Array.from({ length: 24 }, () => true));
    await runtime.onApplicationShutdown();
    expect(await runtime.check()).toBe(false);
  });

  it('preserves scalar precision and prepared execution across pool release', async () => {
    const ids = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'];
    await fixture.admin.query(
      'INSERT INTO fixture_lifecycle.records(tenant_id,id,amount,stamp,payload) VALUES ($1,$2,$3,$4,$5),($1,$6,$7,$8,NULL)',
      [
        bindingA.tenantId,
        ids[0],
        '9007199254740993',
        '2026-01-01T00:00:00.123456Z',
        JSON.stringify({ nested: [null, 'synthetic'] }),
        ids[1],
        '9007199254740994',
        '2026-01-01T00:00:00.123457Z',
      ],
    );
    const runtime = new DatabaseRuntime(
      new AppConfig({ NODE_ENV: 'test', DATABASE_URL: fixture.runtimeUrl }),
    );
    try {
      const first = await preparedScalars(runtime);
      const second = await preparedScalars(runtime);
      expect(second).toEqual(first);
      expect(first.map((row) => row.id)).toEqual(ids);
      expect(first.map((row) => row.amount)).toEqual(['9007199254740993', '9007199254740994']);
      expect(first.map((row) => row.stamp)).toEqual([
        '2026-01-01 00:00:00.123456+00',
        '2026-01-01 00:00:00.123457+00',
      ]);
      expect(first.map((row) => row.payload)).toEqual([{ nested: [null, 'synthetic'] }, null]);
    } finally {
      await runtime.onApplicationShutdown();
    }
  });

  it('rejects a nested independent transaction before a second checkout', async () => {
    await expect(
      fixture.runner.run(requestA, async () =>
        fixture.runner.run(requestB, () => Promise.resolve('invalid')),
      ),
    ).rejects.toThrow();
  });
});
