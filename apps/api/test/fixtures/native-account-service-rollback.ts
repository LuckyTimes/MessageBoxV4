import { protectedColumnCases } from './native-account-service-protected.js';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import assert from 'node:assert/strict';
import { sql, type SQL } from 'drizzle-orm';
import {
  serviceDatabase,
  serviceRequest,
  type ServiceContext,
} from './native-account-service-cases.js';

async function accountRows(c: ServiceContext): Promise<unknown> {
  return (
    await c.h.gateway.auth.database.admin.query(
      'SELECT name,enabled,archived,native_connected,account_generation,config_version,resource_revision,native_binding,accept_messages_after FROM connections.accounts WHERE id=$1',
      [c.scenario.record.accountId],
    )
  ).rows;
}
async function accountRollback(c: ServiceContext, label: string, change: SQL): Promise<void> {
  const before = await accountRows(c);
  await assert.rejects(
    c.h.gateway.runner.run(serviceRequest(c), async (scope) => {
      await serviceDatabase(c, scope).execute(
        sql`UPDATE connections.accounts SET ${change} WHERE id=${c.scenario.record.accountId}`,
      );
    }),
    { code: 'PROVIDER_INBOUND_UNAVAILABLE' },
  );
  assert.deepEqual(await accountRows(c), before);
  c.results.push('pre-COMMIT actual ' + label + ' stale authority rejects and SQL rolls back');
}
async function workspaceRollback(c: ServiceContext, label: string, change: SQL): Promise<void> {
  const read = () =>
    c.h.gateway.auth.database.admin.query(
      'SELECT state,lifecycle_revision FROM workspaces.workspaces WHERE id=$1',
      [c.scenario.actor.tenantId],
    );
  const before = (await read()).rows;
  await assert.rejects(
    c.h.gateway.runner.run(serviceRequest(c), async (scope) => {
      await serviceDatabase(c, scope).execute(
        sql`UPDATE workspaces.workspaces SET ${change} WHERE id=${c.scenario.actor.tenantId}`,
      );
    }),
  );
  assert.deepEqual((await read()).rows, before);
  c.results.push('pre-COMMIT workspace mutation rolls back: ' + label);
}
export async function serviceRollbackCases(c: ServiceContext): Promise<void> {
  const changes: readonly (readonly [string, SQL])[] = [
    ['enabled', sql`enabled=false`],
    ['archive', sql`archived=true,enabled=false`],
    ['native connection', sql`native_connected=false`],
    ['generation', sql`account_generation=account_generation+1`],
    ['config', sql`config_version=config_version+1`],
    ['resource', sql`resource_revision=resource_revision+1`],
  ];
  for (const [name, change] of changes) await accountRollback(c, name, change);
  await workspaceRollback(c, 'revision', sql`lifecycle_revision=lifecycle_revision+1`);
  await workspaceRollback(
    c,
    'suspension',
    sql`state='suspended',lifecycle_revision=lifecycle_revision+1`,
  );
  await protectedColumnCases(c);
  await sourceRollback(c);
  await scopeIsolation(c);
  await revocationRollback(c);
}
async function sourceRollback(c: ServiceContext): Promise<void> {
  const before = await accountRows(c);
  await assert.rejects(
    c.h.gateway.runner.run(serviceRequest(c), async (scope) => {
      await serviceDatabase(c, scope).execute(
        sql`UPDATE connections.accounts SET name='rollback epoch' WHERE id=${c.scenario.record.accountId}`,
      );
      c.h.source.change(c.ref, { runtimeEpoch: 'stopped-and-restarted' });
    }),
  );
  c.h.source.change(c.ref, { runtimeEpoch: 'controlled-epoch:1' });
  assert.deepEqual(await accountRows(c), before);
  c.results.push('pre-COMMIT runtime epoch mutation rejects and rolls back actual SQL');
  const ref = c.h.source.reference(c.h.facade.resolve(c.proof).origin);
  c.h.source.change(ref, { expiresAt: new Date(Date.now() + 600).toISOString() });
  const proof = await c.h.source.privateIssuer().renew(ref);
  const expiring = { ...c, proof, ref };
  await assert.rejects(
    c.h.gateway.runner.run(serviceRequest(expiring), async (scope) => {
      await serviceDatabase(expiring, scope).execute(
        sql`UPDATE connections.accounts SET name='rollback expiry' WHERE id=${c.scenario.record.accountId}`,
      );
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 650);
      });
    }),
  );
  assert.deepEqual(await accountRows(c), before);
  c.results.push('expiry during work denies COMMIT and rolls back actual SQL');
}
async function scopeIsolation(c: ServiceContext): Promise<void> {
  const another = await c.h.source.privateIssuer().renew(c.ref);
  await c.h.gateway.runner.run(serviceRequest(c), async (scope) => {
    await assert.rejects(c.bridge.revalidate(scope, another));
    assert.throws(() =>
      c.h.gateway.app.get<TenantDatabase>(DATABASE).resolve(scope, {
        tenantId: c.scenario.actor.tenantId,
        actorId: c.scenario.actor.actorId,
      }),
    );
  });
  c.results.push(
    'same-source/account different proof lineage and arbitrary human actor cannot authorize scope',
  );
}

async function revocationRollback(c: ServiceContext): Promise<void> {
  const before = await accountRows(c);
  const proof = await c.h.source.privateIssuer().renew(c.ref);
  const current = { ...c, proof };
  await assert.rejects(
    c.h.gateway.runner.run(serviceRequest(current), async (scope) => {
      await serviceDatabase(current, scope).execute(
        sql`UPDATE connections.accounts SET name='rollback revoke' WHERE id=${c.scenario.record.accountId}`,
      );
      c.h.source.privateIssuer().revoke(proof);
    }),
  );
  assert.deepEqual(await accountRows(c), before);
  c.results.push('owning revoke during work denies COMMIT and rolls back actual SQL');
}
