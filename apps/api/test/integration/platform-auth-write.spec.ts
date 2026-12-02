import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { openDatabaseFixture } from '../fixtures/database.js';
import {
  scenario,
  seed,
  persisted,
  hash,
  TechnicalActivation,
} from '../fixtures/platform-auth-write.js';
import {
  PlatformScopeRegistry,
  platformPrincipalLock,
} from '../../src/platform/database/platform-control.adapter.js';
import {
  PinnedPlatformSessionWrites,
  PostgresPlatformSessionWrites,
} from '../../src/platform/database/platform-session-write.adapter.js';
import { CommitUnknownError } from '../../src/platform/database/transaction-runner.js';
import type { PlatformControlOperation } from '../../src/platform/database/platform-control.js';

let fixture: Awaited<ReturnType<typeof openDatabaseFixture>>;
beforeAll(async () => {
  fixture = await openDatabaseFixture('generated');
});
afterAll(async () => {
  await fixture.close();
});
const unchanged = { consumed: false, issued: false, predecessorRevoked: false };

describe('closed platform session writes against PostgreSQL', () => {
  it('denies missing registration and forged intent before checkout', async () => {
    const test = scenario(fixture);
    const empty = new PostgresPlatformSessionWrites(
      fixture.pool,
      new PlatformScopeRegistry(),
      new PinnedPlatformSessionWrites(),
    );
    const checkout = vi.spyOn(fixture.pool, 'checkout');
    await expect(Promise.resolve().then(() => empty.activate({}))).rejects.toThrow();
    await expect(test.executor.activate({})).rejects.toThrow();
    expect(checkout).not.toHaveBeenCalled();
    checkout.mockRestore();
    expect(() => {
      test.workflows.registerActivation(new TechnicalActivation(test.database, hash()));
    }).toThrow();
  });
  it('commits consume issue predecessor revoke and closes private scopes', async () => {
    const test = scenario(fixture);
    await seed(fixture, test);
    await test.executor.activate(test.activation.intent);
    expect(await persisted(fixture, test)).toEqual({
      consumed: true,
      issued: true,
      predecessorRevoked: true,
    });
    expect(test.activation.validations).toBe(2);
    const scope = test.activation.lastScope;
    if (!scope) throw new Error('Missing scope');
    expect(() => test.database.assertActive(scope)).toThrow();
    expect(() => test.database.assertActive({ ...scope })).toThrow();
    await test.executor.terminate(test.termination.intent);
    expect(test.termination.revoked).toBe(true);
  });
  it('serializes the same bootstrap for different principals with one committed issue', async () => {
    const first = scenario(fixture);
    const second = scenario(fixture, first.activation.bootstrapDigest);
    await seed(fixture, first);
    await seed(fixture, second);
    const results = await Promise.allSettled([
      first.executor.activate(first.activation.intent),
      second.executor.activate(second.activation.intent),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(
      (await persisted(fixture, first)).issued !== (await persisted(fixture, second)).issued,
    ).toBe(true);
    expect(first.activation.activations + second.activation.activations).toBe(1);
  });
  it.each([
    ['identity.platform-session.revoke', [randomUUID(), Buffer.alloc(32)]],
    ['identity.platform-session.revoke', []],
    ['identity.platform-bootstrap.current', [Buffer.alloc(31)]],
    ['identity.platform-bootstrap.current', [Buffer.alloc(32)]],
    ['identity.platform-bootstrap.consume', [Buffer.alloc(32), Buffer.alloc(31)]],
    [
      'identity.platform-session.issue',
      [randomUUID(), randomUUID(), Buffer.alloc(32), Buffer.alloc(32), '0', '1', '1'],
    ],
  ] satisfies [PlatformControlOperation, unknown[]][])(
    'denies invalid %s selectors before issuing case %#',
    async (operation, parameters) => {
      const test = scenario(fixture);
      await seed(fixture, test);
      test.activation.before = async (scope) => {
        await test.database.execute(scope, operation, parameters);
      };
      await expect(test.executor.activate(test.activation.intent)).rejects.toThrow();
      expect(await persisted(fixture, test)).toEqual(unchanged);
    },
  );
  it('rejects revocation of newly issued session instead of predecessor', async () => {
    const test = scenario(fixture);
    await seed(fixture, test);
    test.activation.after = async (scope) => {
      await test.database.execute(scope, 'identity.platform-session.revoke', [
        test.activation.principalId,
        Buffer.from(test.activation.sessionDigest, 'hex'),
      ]);
    };
    await expect(test.executor.activate(test.activation.intent)).rejects.toThrow();
    expect(await persisted(fixture, test)).toEqual(unchanged);
  });
  it('rejects issue from a termination stage without side effects', async () => {
    const test = scenario(fixture);
    await seed(fixture, test);
    await test.executor.activate(test.activation.intent);
    test.termination.before = async (scope) => {
      await test.database.execute(
        scope,
        'identity.platform-session.issue',
        test.activation.issueParameters(),
      );
    };
    await expect(test.executor.terminate(test.termination.intent)).rejects.toThrow();
    expect(test.termination.revoked).toBe(false);
  });
  it('rolls back consume issue and predecessor revoke on post-work failure', async () => {
    const test = scenario(fixture);
    await seed(fixture, test);
    test.activation.after = () => Promise.reject(new Error('Synthetic post-write failure'));
    await expect(test.executor.activate(test.activation.intent)).rejects.toThrow();
    expect(await persisted(fixture, test)).toEqual(unchanged);
  });
  it('rejects stale authority at the second owning revalidation', async () => {
    const test = scenario(fixture);
    await seed(fixture, test);
    test.activation.after = () => {
      test.activation.before = () =>
        Promise.reject(new Error('Synthetic stale credential or grant'));
      return Promise.resolve();
    };
    await expect(test.executor.activate(test.activation.intent)).rejects.toThrow();
    expect(await persisted(fixture, test)).toEqual(unchanged);
  });
  it('rejects expired bootstrap using the database clock', async () => {
    const test = scenario(fixture);
    await seed(fixture, test);
    await fixture.admin.query(
      "UPDATE identity.local_auth_bootstraps SET created_at=now()-interval '16 minutes',expires_at=now()-interval '1 minute' WHERE token_hash=$1",
      [Buffer.from(test.activation.bootstrapDigest, 'hex')],
    );
    await expect(test.executor.activate(test.activation.intent)).rejects.toThrow();
    expect(await persisted(fixture, test)).toEqual(unchanged);
  });
  it('rolls back an aborted request and allows a fresh request on the pool', async () => {
    const test = scenario(fixture);
    await seed(fixture, test);
    const controller = new AbortController();
    test.activation.after = () => {
      controller.abort();
      return Promise.resolve();
    };
    await expect(
      test.executor.activate(test.activation.intent, controller.signal),
    ).rejects.toThrow();
    expect(await persisted(fixture, test)).toEqual(unchanged);
    const next = scenario(fixture);
    await seed(fixture, next);
    await next.executor.activate(next.activation.intent);
    expect((await persisted(fixture, next)).issued).toBe(true);
  });
  it('times out behind the same principal reader key without consuming bootstrap', async () => {
    const test = scenario(fixture);
    await seed(fixture, test);
    const key = platformPrincipalLock(test.activation.principalId)[0];
    if (!key) throw new Error('Missing lock');
    await fixture.admin.query('BEGIN');
    await fixture.admin.query('SELECT pg_advisory_xact_lock_shared($1,$2)', [
      key.first,
      key.second,
    ]);
    try {
      await expect(test.executor.activate(test.activation.intent)).rejects.toThrow();
    } finally {
      await fixture.admin.query('ROLLBACK');
    }
    expect(await persisted(fixture, test)).toEqual(unchanged);
  });
  it('makes a principal reader wait while logout holds the exclusive key', async () => {
    const test = scenario(fixture);
    await seed(fixture, test);
    await test.executor.activate(test.activation.intent);
    const entered = Promise.withResolvers<undefined>();
    const release = Promise.withResolvers<undefined>();
    test.termination.before = async () => {
      entered.resolve(undefined);
      await release.promise;
    };
    const terminating = test.executor.terminate(test.termination.intent);
    await entered.promise;
    const key = platformPrincipalLock(test.activation.principalId)[0];
    if (!key) throw new Error('Missing lock');
    const result = await fixture.admin.query<{ acquired: boolean }>(
      'SELECT pg_try_advisory_xact_lock_shared($1,$2) AS acquired',
      [key.first, key.second],
    );
    release.resolve(undefined);
    await terminating;
    expect(result.rows[0]?.acquired).toBe(false);
    expect(test.termination.revoked).toBe(true);
  });
  it('rolls back when bootstrap expires during work before final revalidation', async () => {
    const test = scenario(fixture);
    await seed(fixture, test);
    await fixture.admin.query(
      "UPDATE identity.local_auth_bootstraps SET created_at=now()-interval '14 minutes 59 seconds',expires_at=now()+interval '1 second' WHERE token_hash=$1",
      [Buffer.from(test.activation.bootstrapDigest, 'hex')],
    );
    test.activation.after = async () => {
      await fixture.admin.query('SELECT pg_sleep(1.1)');
    };
    await expect(test.executor.activate(test.activation.intent)).rejects.toThrow();
    expect(await persisted(fixture, test)).toEqual(unchanged);
  });
  it('rejects a copied active scope and leaves all records unchanged', async () => {
    const test = scenario(fixture);
    await seed(fixture, test);
    test.activation.before = (scope) => {
      test.database.assertActive({ ...scope });
      return Promise.resolve();
    };
    await expect(test.executor.activate(test.activation.intent)).rejects.toThrow();
    expect(await persisted(fixture, test)).toEqual(unchanged);
  });
  it('requires matching CSRF in the conditional bootstrap consume', async () => {
    const test = scenario(fixture);
    await seed(fixture, test);
    test.activation.csrf.fill(8);
    await expect(test.executor.activate(test.activation.intent)).rejects.toThrow();
    expect(await persisted(fixture, test)).toEqual(unchanged);
  });
  it('returns unknown after committed acknowledgement loss without replay', async () => {
    const test = scenario(fixture);
    await seed(fixture, test);
    const checkout = fixture.pool.checkout.bind(fixture.pool);
    let injected = false;
    const spy = vi.spyOn(fixture.pool, 'checkout').mockImplementation(async (signal) => {
      const active = await checkout(signal);
      active.client.query = new Proxy(active.client.query, {
        apply(target, receiver, args): unknown {
          const result: unknown = Reflect.apply(target, receiver, args);
          if (args[0] !== 'COMMIT' || injected) return result;
          injected = true;
          if (!(result instanceof Promise)) throw new Error('Expected promise');
          return result.then(() => {
            throw new Error('Synthetic acknowledgement loss');
          });
        },
      });
      return active;
    });
    try {
      await expect(test.executor.activate(test.activation.intent)).rejects.toBeInstanceOf(
        CommitUnknownError,
      );
    } finally {
      spy.mockRestore();
    }
    expect(test.activation.activations).toBe(1);
    const next = scenario(fixture);
    await seed(fixture, next);
    await next.executor.activate(next.activation.intent);
    expect((await persisted(fixture, next)).issued).toBe(true);
    expect(await persisted(fixture, test)).toEqual({
      consumed: true,
      issued: true,
      predecessorRevoked: true,
    });
  });
});
