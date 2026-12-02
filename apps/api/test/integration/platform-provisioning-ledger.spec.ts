import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openDatabaseFixture, type DatabaseFixture } from '../fixtures/database.js';
import { provisioningLedgerStatements } from '../../src/modules/workspaces/infrastructure/platform-provisioning-adapter.js';
import { mapProvisioningIntent } from '../../src/modules/workspaces/infrastructure/persistence/platform-provisioning.mapper.js';

let fixture: DatabaseFixture;
type Selector = Readonly<{ deploymentId: string; platformPrincipalId: string; intentKey: string }>;
function selector(): Selector {
  return {
    deploymentId: 'synthetic-ledger',
    platformPrincipalId: randomUUID(),
    intentKey: randomUUID(),
  };
}
function parameters(key: Selector): string[] {
  return [key.deploymentId, key.platformPrincipalId, key.intentKey];
}
function reservation(key: Selector): string[] {
  return [
    ...parameters(key),
    randomUUID(),
    randomUUID(),
    randomUUID(),
    'synthetic-v1',
    'A'.repeat(43),
  ];
}
async function transaction<T>(
  key: Selector,
  purpose: string,
  work: (client: Client) => Promise<T>,
): Promise<T> {
  const client = new Client({ connectionString: fixture.runtimeUrl });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      "SELECT set_config('messagebox.control_purpose',$1,true),set_config('messagebox.provisioning_deployment_id',$2,true),set_config('messagebox.provisioning_actor_id',$3,true),set_config('messagebox.provisioning_intent_key',$4,true)",
      [purpose, ...parameters(key)],
    );
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}
async function reserve(
  key: Selector,
  values = reservation(key),
): Promise<readonly Record<string, unknown>[]> {
  return transaction(
    key,
    'workspaces.provisioning.reserve',
    async (client) =>
      (await client.query<Record<string, unknown>>(provisioningLedgerStatements.reserve, values))
        .rows,
  );
}
async function read(
  key: Selector,
  purpose = 'workspaces.provisioning.replay',
): Promise<readonly Record<string, unknown>[]> {
  return transaction(
    key,
    purpose,
    async (client) =>
      (
        await client.query<Record<string, unknown>>(
          provisioningLedgerStatements.read,
          parameters(key),
        )
      ).rows,
  );
}

describe('provisioning ledger SQL/RLS component (not platform authority)', () => {
  beforeAll(async () => {
    fixture = await openDatabaseFixture('generated');
  });
  afterAll(async () => {
    await fixture.close();
  });

  it('persists stable IDs and key version without a password projection', async () => {
    const key = selector();
    const values = reservation(key);
    await reserve(key, values);
    const rows = await read(key);
    expect(rows).toHaveLength(1);
    const intent = mapProvisioningIntent(rows[0]);
    expect(intent.identity.operationId).toBe(values[3]);
    expect(intent.identity.tenantId).toBe(values[4]);
    expect(intent.identity.ownerId).toBe(values[5]);
    expect(intent.fingerprint.keyId).toBe('synthetic-v1');
    expect(intent.state).toBe('reserved');
    expect(Object.keys(rows[0] ?? {})).not.toContain('password');
  });

  it('serializes parallel duplicate reservations with one stable winner', async () => {
    const key = selector();
    const results = await Promise.all([reserve(key), reserve(key)]);
    expect(results.map((rows) => rows.length).sort()).toEqual([0, 1]);
    const rows = await read(key);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toEqual(results.flat()[0]);
  });

  it('does not replace the fingerprint or IDs on a conflicting retry', async () => {
    const key = selector();
    const first = await reserve(key);
    const changed = reservation(key);
    changed[7] = 'B'.repeat(43);
    expect(await reserve(key, changed)).toEqual([]);
    expect(await read(key)).toEqual(first);
    expect(() =>
      mapProvisioningIntent(first[0]).matchRequest({
        keyId: 'synthetic-v1',
        digest: changed[7] ?? '',
      }),
    ).toThrow('Provisioning intent conflicts');
  });

  it('does not disclose a reserved result under a different actor selector', async () => {
    const key = selector();
    await reserve(key);
    const other = { ...key, platformPrincipalId: randomUUID() };
    const rows = await transaction(
      other,
      'workspaces.provisioning.replay',
      async (client) =>
        (
          await client.query<Record<string, unknown>>(
            provisioningLedgerStatements.read,
            parameters(key),
          )
        ).rows,
    );
    expect(rows).toEqual([]);
  });

  it('does not disclose results under a wrong deployment or intent selector', async () => {
    const key = selector();
    await reserve(key);
    const wrongDeployment = await transaction(
      { ...key, deploymentId: 'other' },
      'workspaces.provisioning.replay',
      async (client) =>
        (
          await client.query<Record<string, unknown>>(
            provisioningLedgerStatements.read,
            parameters(key),
          )
        ).rows,
    );
    const wrongIntent = await transaction(
      { ...key, intentKey: randomUUID() },
      'workspaces.provisioning.replay',
      async (client) =>
        (
          await client.query<Record<string, unknown>>(
            provisioningLedgerStatements.read,
            parameters(key),
          )
        ).rows,
    );
    expect(wrongDeployment).toEqual([]);
    expect(wrongIntent).toEqual([]);
  });

  it('rejects insert through replay purpose and hides rows from tenant purpose', async () => {
    const key = selector();
    await expect(
      transaction(key, 'workspaces.provisioning.replay', async (client) =>
        client.query(provisioningLedgerStatements.reserve, reservation(key)),
      ),
    ).rejects.toMatchObject({ code: '42501' });
    await reserve(key);
    expect(await read(key, 'tenant')).toEqual([]);
  });

  it('completes only the matching reserved operation and preserves its identity', async () => {
    const key = selector();
    const values = reservation(key);
    await reserve(key, values);
    const wrong = await transaction(key, 'workspaces.provisioning.apply', async (client) =>
      client.query(provisioningLedgerStatements.complete, [...parameters(key), randomUUID()]),
    );
    expect(wrong.rowCount).toBe(0);
    const completed = await transaction(key, 'workspaces.provisioning.apply', async (client) =>
      client.query(provisioningLedgerStatements.complete, [...parameters(key), values[3]]),
    );
    expect(mapProvisioningIntent(completed.rows[0]).state).toBe('completed');
    expect(mapProvisioningIntent((await read(key))[0]).identity.tenantId).toBe(values[4]);
  });

  it('rolls failed apply completion back while retaining reservation IDs', async () => {
    const key = selector();
    const values = reservation(key);
    const before = await reserve(key, values);
    await expect(
      transaction(key, 'workspaces.provisioning.apply', async (client) => {
        await client.query(provisioningLedgerStatements.complete, [...parameters(key), values[3]]);
        throw new Error('synthetic apply failure');
      }),
    ).rejects.toThrow('synthetic apply failure');
    expect(await read(key)).toEqual(before);
  });

  it('denies mutation of reservation identity and fingerprint columns', async () => {
    const key = selector();
    await reserve(key);
    await expect(
      transaction(key, 'workspaces.provisioning.apply', async (client) =>
        client.query(
          'UPDATE workspaces.provisioning_intents SET tenant_id=$1 WHERE deployment_id=$2',
          [randomUUID(), key.deploymentId],
        ),
      ),
    ).rejects.toMatchObject({ code: '42501' });
    await expect(
      transaction(key, 'workspaces.provisioning.apply', async (client) =>
        client.query(
          'UPDATE workspaces.provisioning_intents SET fingerprint_digest=$1 WHERE deployment_id=$2',
          ['B'.repeat(43), key.deploymentId],
        ),
      ),
    ).rejects.toMatchObject({ code: '42501' });
  });

  it('denies deleting durable intent and reverting completed state', async () => {
    const key = selector();
    const values = reservation(key);
    await reserve(key, values);
    await expect(
      transaction(key, 'workspaces.provisioning.apply', async (client) =>
        client.query('DELETE FROM workspaces.provisioning_intents WHERE deployment_id=$1', [
          key.deploymentId,
        ]),
      ),
    ).rejects.toMatchObject({ code: '42501' });
    await transaction(key, 'workspaces.provisioning.apply', async (client) =>
      client.query(provisioningLedgerStatements.complete, [...parameters(key), values[3]]),
    );
    const reset = await transaction(key, 'workspaces.provisioning.apply', async (client) =>
      client.query("UPDATE workspaces.provisioning_intents SET state='reserved' WHERE id=$1", [
        values[3],
      ]),
    );
    expect(reset.rowCount).toBe(0);
    expect(mapProvisioningIntent((await read(key))[0]).state).toBe('completed');
  });

  it('has forced RLS and no broad runtime update privilege', async () => {
    const result = await fixture.admin.query(
      "SELECT c.relrowsecurity,c.relforcerowsecurity,has_table_privilege('mb4_runtime',c.oid,'UPDATE') AS broad_update,has_column_privilege('mb4_runtime',c.oid,'state','UPDATE') AS state_update FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='workspaces' AND c.relname='provisioning_intents'",
    );
    expect(result.rows).toEqual([
      { relrowsecurity: true, relforcerowsecurity: true, broad_update: false, state_update: true },
    ]);
  });
});
