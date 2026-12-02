import { openLocalAuthFixture } from '../fixtures/local-auth.js';
import { openProvisioningHttpFixture } from '../fixtures/platform-provisioning.js';
import { WorkspaceAuthorityFacade } from '../../src/modules/workspaces/application/workspace-authority.facade.js';
import { PlatformLifecycleRegistry } from '../../src/platform/database/platform-workspace-lifecycle.adapter.js';
import { PlatformCompletionRegistry } from '../../src/platform/database/platform-completion.adapter.js';
import { PlatformScopeRegistry } from '../../src/platform/database/platform-control.adapter.js';
import { mintTestAdmission, createTestAdmissionRegistry } from '../fixtures/database.js';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Client } from 'pg';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppConfig } from '../../src/platform/config/app-config.js';
import { DatabaseRuntime } from '../../src/platform/database/database.module.js';
import { PostgresTransactionRunner } from '../../src/platform/database/transaction-runner.adapter.js';
import { ScopeRegistry, TenantDatabase } from '../../src/platform/database/transaction.js';
import type { TransactionRequest } from '../../src/platform/database/transaction-runner.js';
import type { TransactionScope } from '../../src/platform/database/transaction-scope.js';
import { RecordEventUseCase } from '../../src/modules/audit/application/record-event.js';
import { DrizzleAuditRepository } from '../../src/modules/audit/infrastructure/persistence/drizzle-audit.repository.js';
import { WorkspaceLifecycleFacade } from '../../src/modules/workspaces/application/workspace-lifecycle.facade.js';
import { DrizzleWorkspaceLifecycleRepository } from '../../src/modules/workspaces/infrastructure/persistence/drizzle-workspace-lifecycle.repository.js';

const fixtureSchema = z.object({
  marker: z.literal('messagebox-synthetic-database-v1'),
  database: z.literal('mb4_synthetic_verify'),
  adminUrl: z.url(),
  runtimeUrl: z.url(),
});
let admin: Client;
let runtime: DatabaseRuntime;
let runner: PostgresTransactionRunner;
let database: TenantDatabase;
let workspaces: WorkspaceLifecycleFacade;
let runtimeUrl: string;
let tenantA: string;
let tenantB: string;
let actor: string;

function request(tenantId: string, mode: 'shared' | 'exclusive' = 'shared'): TransactionRequest {
  return {
    admission: mintTestAdmission({ tenantId, actorId: actor }),
    operationId: randomUUID(),
    locks: [{ rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode }],
  };
}
async function auditCount(): Promise<number> {
  const result = await admin.query<{ count: string }>(
    'SELECT count(*) FROM audit.events WHERE tenant_id=$1',
    [tenantA],
  );
  return Number(result.rows[0]?.count);
}
async function configure(): Promise<void> {
  const manifest = fixtureSchema.parse(
    JSON.parse(
      await readFile(
        new URL('../../../../.cache/messagebox-v4/MB4-020/runtime-fixture.json', import.meta.url),
        'utf8',
      ),
    ),
  );
  const adminUrl = new URL(manifest.adminUrl);
  const userUrl = new URL(manifest.runtimeUrl);
  for (const url of [adminUrl, userUrl]) {
    if (
      url.hostname !== '127.0.0.1' ||
      url.port !== '15433' ||
      url.pathname !== '/mb4_synthetic_verify'
    ) {
      throw new Error('Not the approved synthetic database');
    }
  }
  if (adminUrl.username !== 'mb4_fixture_admin' || userUrl.username !== 'mb4_runtime') {
    throw new Error('Unexpected synthetic roles');
  }
  runtimeUrl = userUrl.href;
  admin = new Client({ connectionString: adminUrl.href });
  await admin.connect();
  runtime = new DatabaseRuntime(new AppConfig({ NODE_ENV: 'test', DATABASE_URL: runtimeUrl }));
  const registry = new ScopeRegistry();
  database = new TenantDatabase(registry);
  runner = new PostgresTransactionRunner(runtime.pool, registry, createTestAdmissionRegistry());
  const controls = new PlatformScopeRegistry();
  workspaces = new WorkspaceLifecycleFacade(
    runner,
    new DrizzleWorkspaceLifecycleRepository(database),
    new RecordEventUseCase(runner, new DrizzleAuditRepository(database)),
    new WorkspaceAuthorityFacade(
      new PlatformCompletionRegistry(controls, registry),
      new PlatformLifecycleRegistry(controls, registry),
    ),
  );
}

describe('workspace lifecycle against generated schema and real runtime role', () => {
  beforeAll(configure);
  beforeEach(async () => {
    tenantA = randomUUID();
    tenantB = randomUUID();
    actor = randomUUID();
    await admin.query(
      `INSERT INTO workspaces.workspaces
      (id, provisioning_operation_id, state, lifecycle_revision)
      VALUES ($1,$2,'active',2),($3,$4,'active',2)`,
      [tenantA, randomUUID(), tenantB, randomUUID()],
    );
  });
  afterEach(async () => {
    await admin.query('DELETE FROM audit.events WHERE tenant_id = ANY($1::uuid[])', [
      [tenantA, tenantB],
    ]);
    await admin.query('DELETE FROM workspaces.workspaces WHERE id = ANY($1::uuid[])', [
      [tenantA, tenantB],
    ]);
  });
  afterAll(async () => {
    await runtime.onApplicationShutdown();
    await admin.end();
  });

  it('returns distinct immutable namespace identities for two scoped tenants', async () => {
    const a = await runner.run(request(tenantA), (scope) => workspaces.requireActive(scope));
    const b = await runner.run(request(tenantB), (scope) => workspaces.requireActive(scope));
    expect(a).toEqual({ tenantId: tenantA, namespaceId: tenantA, lifecycleRevision: 2 });
    expect(b).toEqual({ tenantId: tenantB, namespaceId: tenantB, lifecycleRevision: 2 });
  });

  it('denies lifecycle writes from ordinary tenant admission even with an exclusive fence', async () => {
    await expect(
      runner.run(request(tenantA, 'exclusive'), (scope) =>
        workspaces.changeState(scope, { targetState: 'suspended', expectedLifecycleRevision: 2 }),
      ),
    ).rejects.toThrow();
    expect(
      await runner.run(request(tenantA), (scope) => workspaces.requireActive(scope)),
    ).toMatchObject({ lifecycleRevision: 2 });
    expect(await auditCount()).toBe(0);
  });

  it('denies tenant callers attempting provisioning or forged completion receipts', async () => {
    await expect(
      runner.run(request(tenantA, 'exclusive'), (scope) =>
        workspaces.prepareInactive(scope, { displayName: 'Unauthorized' }),
      ),
    ).rejects.toThrow();
    await expect(
      runner.run(request(tenantA, 'exclusive'), (scope) =>
        workspaces.activateProvisioning(scope, { ownerReceipt: {}, accessReceipt: {} }),
      ),
    ).rejects.toThrow();
    expect(await auditCount()).toBe(0);
  });

  it('rejects copied and closed transaction scopes rather than authorizing cached state', async () => {
    const closed = await runner.run(request(tenantA), async (scope): Promise<TransactionScope> => {
      await expect(workspaces.requireActive({ ...scope })).rejects.toThrow();
      return scope;
    });
    await expect(workspaces.requireActive(closed)).rejects.toThrow();
  });

  it('enforces FORCE RLS and immutable column privileges for the nonowner runtime', async () => {
    const metadata = await admin.query<{ relrowsecurity: boolean; relforcerowsecurity: boolean }>(
      "SELECT relrowsecurity,relforcerowsecurity FROM pg_class WHERE oid='workspaces.workspaces'::regclass",
    );
    expect(metadata.rows[0]).toEqual({ relrowsecurity: true, relforcerowsecurity: true });
    await expect(
      runner.run(request(tenantA, 'exclusive'), (scope) =>
        database
          .resolve(scope, { tenantId: tenantA, actorId: actor })
          .execute(sql`UPDATE workspaces.workspaces SET id=${tenantB} WHERE id=${tenantA}`),
      ),
    ).rejects.toThrow();
    await expect(
      runner.run(request(tenantA, 'exclusive'), (scope) =>
        database
          .resolve(scope, { tenantId: tenantA, actorId: actor })
          .execute(
            sql`UPDATE workspaces.workspaces SET provisioning_operation_id=${randomUUID()} WHERE id=${tenantA}`,
          ),
      ),
    ).rejects.toThrow();
    expect(
      await runner.run(request(tenantB), (scope) => workspaces.requireActive(scope)),
    ).toMatchObject({ tenantId: tenantB });
  });

  it('applies target RLS before predicate-free reads and writes', async () => {
    const seen = await runner.run(request(tenantA, 'exclusive'), async (scope) => {
      const db = database.resolve(scope, { tenantId: tenantA, actorId: actor });
      const rows = await db.execute<{ id: string }>(sql`SELECT id FROM workspaces.workspaces`);
      await db.execute(sql`UPDATE workspaces.workspaces SET state='suspended'`);
      return rows.rows;
    });
    expect(seen).toEqual([{ id: tenantA }]);
    expect(
      await runner.run(request(tenantB), (scope) => workspaces.requireActive(scope)),
    ).toMatchObject({ tenantId: tenantB });
    await expect(
      runner.run(request(tenantA), (scope) => workspaces.requireActive(scope)),
    ).rejects.toThrow();
  });

  it('hides all rows without context and rejects malformed context without leakage', async () => {
    const raw = new Client({ connectionString: runtimeUrl });
    await raw.connect();
    try {
      expect((await raw.query('SELECT id FROM workspaces.workspaces')).rows).toEqual([]);
      await raw.query('BEGIN');
      await raw.query("SELECT set_config('messagebox.tenant_id','malformed',true)");
      expect((await raw.query('SELECT id FROM workspaces.workspaces')).rows).toEqual([]);
      await raw.query('ROLLBACK');
    } finally {
      await raw.end();
    }
  });

  it('denies provisioning rows and ordinary-tenant activation', async () => {
    await admin.query("UPDATE workspaces.workspaces SET state='provisioning' WHERE id=$1", [
      tenantA,
    ]);
    await expect(
      runner.run(request(tenantA), (scope) => workspaces.requireActive(scope)),
    ).rejects.toThrow();
    await expect(
      runner.run(request(tenantA, 'exclusive'), (scope) =>
        workspaces.changeState(scope, { targetState: 'active', expectedLifecycleRevision: 2 }),
      ),
    ).rejects.toThrow();
  });
});

describe('compiled lifecycle rejects tenant authority', () => {
  it.each(['owner', 'tenant_admin', 'manager', 'supervisor'] as const)(
    'denies foreign lifecycle reads and writes by %s',
    async (role) => {
      const local = await openLocalAuthFixture();
      const http = await openProvisioningHttpFixture();
      try {
        const scenario = await local.seed({
          role: role === 'manager' || role === 'supervisor' ? 'manager' : 'tenant_admin',
          actorOwner: role === 'owner',
        });
        await local.database.admin.query('UPDATE identity.memberships SET role=$1 WHERE id=$2', [
          role === 'owner' ? 'tenant_admin' : role,
          scenario.membershipId,
        ]);
        const foreign = await local.seed();
        const endpoint = http.endpoint + '/' + foreign.tenantId + '/lifecycle';
        const headers = { cookie: 'mb_session=' + scenario.cookie };
        const read = await fetch(endpoint, { headers });
        expect(read.status).toBe(401);
        const change = await fetch(endpoint, {
          method: 'PATCH',
          headers: {
            ...headers,
            origin: 'https://provisioning.example.invalid',
            'content-type': 'application/json',
          },
          body: JSON.stringify({ targetState: 'suspended', expectedLifecycleRevision: 2 }),
        });
        expect(change.status).toBe(401);
        expect(await read.json()).toMatchObject({ error: { code: 'SESSION_UNAVAILABLE' } });
        expect(await change.json()).toMatchObject({ error: { code: 'SESSION_UNAVAILABLE' } });
      } finally {
        await http.close();
        await local.close();
      }
    },
  );
});
