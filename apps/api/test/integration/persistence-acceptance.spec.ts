import { afterAll, beforeAll, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import {
  openDatabaseFixture,
  bindingA,
  bindingB,
  requestA,
  requestB,
  type DatabaseFixture,
} from '../fixtures/database.js';
import { ScopeRegistry, TenantDatabase } from '../../src/platform/database/transaction.js';
import { PostgresTransactionRunner } from '../../src/platform/database/transaction-runner.adapter.js';
import {
  IdentityTenantAdmissionVerifier,
  TenantAdmissionRegistry,
} from '../../src/platform/database/tenant-admission.js';
import type {
  TransactionScope,
  TrustedTenantBinding,
} from '../../src/platform/database/transaction-scope.js';
import { DomainError } from '../../src/shared/domain/domain-error.js';
import { mapHttpError } from '../../src/platform/http/errors.js';

class Conflict extends DomainError {
  readonly code = 'VERSION_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('PRIVATE_VERSION_DETAILS');
  }
}
class Revoked extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('PRIVATE_AUTHORITY_DETAILS');
  }
}
class CurrentAuthority extends IdentityTenantAdmissionVerifier {
  readonly proof = Object.freeze({});
  constructor(private readonly database: TenantDatabase) {
    super();
  }
  resolve(proof: unknown): TrustedTenantBinding {
    if (proof !== this.proof) throw new Revoked();
    return bindingA;
  }
  async revalidate(scope: TransactionScope, proof: unknown): Promise<void> {
    const rows = await this.database
      .resolve(scope, this.resolve(proof))
      .execute<{ amount: string }>(
        sql`SELECT amount FROM fixture_transaction.records WHERE id='authority'`,
      );
    if (rows.rows[0]?.amount !== '1') throw new Revoked();
  }
}
let fixture: DatabaseFixture;
beforeAll(async () => {
  fixture = await openDatabaseFixture('fixture_transaction');
});
afterAll(async () => {
  await fixture.close();
});
function authorized() {
  const scopes = new ScopeRegistry();
  const database = new TenantDatabase(scopes);
  const verifier = new CurrentAuthority(database);
  const registry = new TenantAdmissionRegistry();
  registry.registerIdentityVerifier(verifier);
  return {
    database,
    request: { ...requestA, admission: verifier.proof },
    runner: new PostgresTransactionRunner(fixture.pool, scopes, registry),
  };
}
async function authority(): Promise<void> {
  await fixture.admin.query(
    "INSERT INTO fixture_transaction.records(tenant_id,id,amount) VALUES ($1,'authority',1) ON CONFLICT(tenant_id,id) DO UPDATE SET amount=1",
    [bindingA.tenantId],
  );
}
async function revoke(scope: TransactionScope): Promise<void> {
  await fixture.database
    .resolve(scope, bindingA)
    .execute(sql`UPDATE fixture_transaction.records SET amount=2 WHERE id='authority'`);
}
const exclusive = {
  ...requestA,
  locks: requestA.locks.map((key) => ({ ...key, mode: 'exclusive' as const })),
};
async function effect(
  database: TenantDatabase,
  scope: TransactionScope,
  id: string,
): Promise<void> {
  await database
    .resolve(scope, bindingA)
    .execute(
      sql`INSERT INTO fixture_transaction.records(tenant_id,id) VALUES (${bindingA.tenantId},${id})`,
    );
}
async function state(id: string): Promise<readonly { id: string; amount: string }[]> {
  return (
    await fixture.admin.query<{ id: string; amount: string }>(
      "SELECT id,amount FROM fixture_transaction.records WHERE tenant_id=$1 AND id IN ('authority',$2) ORDER BY id",
      [bindingA.tenantId, id],
    )
  ).rows;
}

it('denies a stale writer after the exclusive authority mutation wins', async () => {
  await authority();
  const owner = authorized();
  const changed = Promise.withResolvers<undefined>();
  const release = Promise.withResolvers<undefined>();
  const revoker = fixture.runner.run(exclusive, async (scope) => {
    await revoke(scope);
    changed.resolve(undefined);
    await release.promise;
  });
  await changed.promise;
  const writer = owner.runner.run(owner.request, (scope) =>
    effect(owner.database, scope, 'revoke-first'),
  );
  release.resolve(undefined);
  await revoker;
  await expect(writer).rejects.toBeInstanceOf(Revoked);
  expect(await state('revoke-first')).toEqual([{ id: 'authority', amount: '2' }]);
});
it('commits authorized work before the waiting revoke and then rejects stale authority', async () => {
  await authority();
  const owner = authorized();
  const staged = Promise.withResolvers<undefined>();
  const release = Promise.withResolvers<undefined>();
  const writer = owner.runner.run(owner.request, async (scope) => {
    await effect(owner.database, scope, 'write-first');
    staged.resolve(undefined);
    await release.promise;
  });
  await staged.promise;
  const revoker = fixture.runner.run(exclusive, revoke);
  expect(await state('write-first')).toEqual([{ id: 'authority', amount: '1' }]);
  release.resolve(undefined);
  await writer;
  await revoker;
  await expect(
    owner.runner.run(owner.request, (scope) => effect(owner.database, scope, 'write-after-revoke')),
  ).rejects.toBeInstanceOf(Revoked);
  expect(await state('write-first')).toEqual([
    { id: 'authority', amount: '2' },
    { id: 'write-first', amount: '0' },
  ]);
  expect(await state('write-after-revoke')).toEqual([{ id: 'authority', amount: '2' }]);
});
async function cas(scope: TransactionScope, generation: string, id: string): Promise<void> {
  const db = fixture.database.resolve(scope, bindingA);
  await effect(fixture.database, scope, id);
  const updated = await db.execute(sql`UPDATE fixture_transaction.records SET amount=amount+1
    WHERE id='cas' AND amount=1 AND payload->>'generation'=${generation} RETURNING amount`);
  if (updated.rows.length !== 1) throw new Conflict();
}
async function seedCas(): Promise<void> {
  await fixture.admin.query(
    "INSERT INTO fixture_transaction.records(tenant_id,id,amount,payload) VALUES ($1,'cas',1,$2) ON CONFLICT(tenant_id,id) DO UPDATE SET amount=1,payload=EXCLUDED.payload",
    [bindingA.tenantId, JSON.stringify({ generation: '7' })],
  );
}
it('allows one same-version writer and rolls back the losing staged effect', async () => {
  await seedCas();
  const entered = Promise.withResolvers<undefined>();
  const release = Promise.withResolvers<undefined>();
  const first = fixture.runner.run(requestA, async (scope) => {
    await cas(scope, '7', 'cas-first');
    entered.resolve(undefined);
    await release.promise;
  });
  await entered.promise;
  const second = fixture.runner.run(requestA, (scope) => cas(scope, '7', 'cas-second'));
  release.resolve(undefined);
  const outcomes = await Promise.allSettled([first, second]);
  expect(outcomes[0].status).toBe('fulfilled');
  expect(outcomes[1].status).toBe('rejected');
  const rejected = outcomes[1];
  if (rejected.status !== 'rejected') throw new Error('Expected conflict');
  expect(rejected.reason).toBeInstanceOf(Conflict);
  const safe = mapHttpError(rejected.reason, 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee');
  expect(safe.status).toBe(409);
  expect(JSON.stringify(safe)).not.toContain('PRIVATE_VERSION_DETAILS');
  const rows = await fixture.admin.query<{ id: string; amount: string }>(
    "SELECT id,amount FROM fixture_transaction.records WHERE tenant_id=$1 AND id IN ('cas','cas-first','cas-second') ORDER BY id",
    [bindingA.tenantId],
  );
  expect(rows.rows).toEqual([
    { id: 'cas', amount: '2' },
    { id: 'cas-first', amount: '0' },
  ]);
});
it('rejects a stale generation without changing version or leaving a staged effect', async () => {
  await seedCas();
  await expect(
    fixture.runner.run(requestA, (scope) => cas(scope, '6', 'stale-generation')),
  ).rejects.toBeInstanceOf(Conflict);
  const rows = await fixture.admin.query<{ id: string; amount: string; generation: string }>(
    "SELECT id,amount,payload->>'generation' AS generation FROM fixture_transaction.records WHERE tenant_id=$1 AND id IN ('cas','stale-generation') ORDER BY id",
    [bindingA.tenantId],
  );
  expect(rows.rows).toEqual([{ id: 'cas', amount: '1', generation: '7' }]);
});
it('keeps simultaneous A and B contexts and equal external keys isolated', async () => {
  await fixture.admin.query(
    "INSERT INTO fixture_transaction.records(tenant_id,id,amount) VALUES ($1,'parallel',11),($2,'parallel',22)",
    [bindingA.tenantId, bindingB.tenantId],
  );
  const a = Promise.withResolvers<undefined>();
  const b = Promise.withResolvers<undefined>();
  const read = async (scope: TransactionScope, binding: TrustedTenantBinding) => {
    const result = await fixture.database
      .resolve(scope, binding)
      .execute<{ amount: string; tenant: string; pid: number }>(
        sql`SELECT amount,current_setting('messagebox.tenant_id') AS tenant,pg_backend_pid() AS pid FROM fixture_transaction.records WHERE id='parallel'`,
      );
    return result.rows;
  };
  const results = await Promise.all([
    fixture.runner.run(requestA, async (scope) => {
      a.resolve(undefined);
      await b.promise;
      return read(scope, bindingA);
    }),
    fixture.runner.run(requestB, async (scope) => {
      b.resolve(undefined);
      await a.promise;
      return read(scope, bindingB);
    }),
  ]);
  expect(results[0].map(({ amount, tenant }) => ({ amount, tenant }))).toEqual([
    { amount: '11', tenant: bindingA.tenantId },
  ]);
  expect(results[1].map(({ amount, tenant }) => ({ amount, tenant }))).toEqual([
    { amount: '22', tenant: bindingB.tenantId },
  ]);
  expect(typeof results[0][0]?.pid).toBe('number');
  expect(typeof results[1][0]?.pid).toBe('number');
  expect(results[0][0]?.pid).not.toBe(results[1][0]?.pid);
});
it('reuses the failed A connection for B without tenant or staged-write leakage', async () => {
  const single = await openDatabaseFixture('fixture_lifecycle');
  let pid = 0;
  try {
    await expect(
      single.runner.run(requestA, async (scope) => {
        const db = single.database.resolve(scope, bindingA);
        const first = await db.execute<{ pid: number }>(sql`SELECT pg_backend_pid() AS pid`);
        pid = first.rows[0]?.pid ?? 0;
        await db.execute(
          sql`INSERT INTO fixture_lifecycle.records(tenant_id,id) VALUES (${bindingA.tenantId},'rollback-A')`,
        );
        throw new Conflict();
      }),
    ).rejects.toBeInstanceOf(Conflict);
    const next = await single.runner.run(requestB, async (scope) => {
      const db = single.database.resolve(scope, bindingB);
      const context = await db.execute<{ pid: number; tenant: string }>(
        sql`SELECT pg_backend_pid() AS pid,current_setting('messagebox.tenant_id') AS tenant`,
      );
      const rows = await db.execute(sql`SELECT * FROM fixture_lifecycle.records`);
      return { context: context.rows, rows: rows.rows };
    });
    expect(pid).toBeGreaterThan(0);
    expect(next).toEqual({ context: [{ pid, tenant: bindingB.tenantId }], rows: [] });
    expect(
      (
        await single.admin.query(
          "SELECT count(*) AS count FROM fixture_lifecycle.records WHERE id='rollback-A'",
        )
      ).rows,
    ).toEqual([{ count: '0' }]);
  } finally {
    await single.close();
  }
});
