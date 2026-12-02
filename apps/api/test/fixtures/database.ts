import { readFile } from 'node:fs/promises';
import { Pool, Client } from 'pg';
import { z } from 'zod';
import { PostgresTransactionRunner } from '../../src/platform/database/transaction-runner.adapter.js';
import {
  DatabasePool,
  ScopeRegistry,
  TenantDatabase,
} from '../../src/platform/database/transaction.js';
import {
  IdentityTenantAdmissionVerifier,
  TenantAdmissionRegistry,
} from '../../src/platform/database/tenant-admission.js';
import type {
  TrustedTenantBinding,
  TransactionScope,
} from '../../src/platform/database/transaction-scope.js';
import type { TransactionRequest } from '../../src/platform/database/transaction-runner.js';

const testProofs = new WeakMap<object, TrustedTenantBinding>();
export function mintTestAdmission(binding: TrustedTenantBinding): object {
  const proof = Object.freeze({});
  testProofs.set(proof, Object.freeze({ ...binding }));
  return proof;
}
class TestAdmissionVerifier extends IdentityTenantAdmissionVerifier {
  resolve(proof: unknown): TrustedTenantBinding {
    const binding = typeof proof === 'object' && proof !== null ? testProofs.get(proof) : undefined;
    if (!binding) throw new Error('Unregistered test admission');
    return binding;
  }
  revalidate(scope: TransactionScope, proof: unknown): Promise<void> {
    if (this.resolve(proof).tenantId !== scope.tenantId)
      throw new Error('Test admission tenant mismatch');
    return Promise.resolve();
  }
}
export function createTestAdmissionRegistry(): TenantAdmissionRegistry {
  const admission = new TenantAdmissionRegistry();
  admission.registerIdentityVerifier(new TestAdmissionVerifier());
  return admission;
}

import { admittedPolicyReceipt, isSuccessorPolicyBatch } from './user-policy-runtime-admission.mjs';

const manifestSchema = z.object({
  marker: z.literal('messagebox-synthetic-database-v1'),
  runId: z.string().regex(/^mb4020_[a-z0-9_]+$/),
  database: z.literal('mb4_synthetic_verify'),
  adminUrl: z.url(),
  runtimeUrl: z.url(),
  generatedBatch: z.string().optional(),
  generatedReceiptSha256: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .optional(),
});
export const tenantA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const tenantB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const bindingA = Object.freeze({ tenantId: tenantA, actorId: 'fixture-actor-a' });
export const bindingB = Object.freeze({ tenantId: tenantB, actorId: 'fixture-actor-b' });
export const requestA: TransactionRequest = Object.freeze({
  admission: mintTestAdmission(bindingA),
  operationId: 'fixture-operation-a',
  locks: Object.freeze([
    {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: tenantA,
      resourceId: tenantA,
      mode: 'shared',
    } satisfies TransactionRequest['locks'][number],
  ]),
});
export const requestB: TransactionRequest = Object.freeze({
  admission: mintTestAdmission(bindingB),
  operationId: 'fixture-operation-b',
  locks: Object.freeze([
    {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: tenantB,
      resourceId: tenantB,
      mode: 'shared',
    } satisfies TransactionRequest['locks'][number],
  ]),
});

export type DatabaseFixture = Readonly<{
  admin: Client;
  database: TenantDatabase;
  runner: PostgresTransactionRunner;
  pool: DatabasePool;
  runtimeUrl: string;
  close: () => Promise<void>;
}>;

export async function openDatabaseFixture(
  schema: 'fixture_transaction' | 'fixture_tenant' | 'fixture_lifecycle' | 'generated',
): Promise<DatabaseFixture> {
  const { manifest, adminUrl, runtimeUrl } = await readManifest();
  if (schema === 'generated' || isSuccessorPolicyBatch(manifest.generatedBatch))
    await verifySuccessorManifest(manifest);
  const admin = new Client({ connectionString: adminUrl.href });
  await admin.connect();
  const identity = await admin.query<{ name: string }>('SELECT current_database() AS name');
  if (identity.rows[0]?.name !== manifest.database) throw new Error('Fixture identity mismatch');
  if (schema === 'generated') {
    await verifyGenerated(admin, manifest.generatedReceiptSha256);
  } else {
    await prepareTables(admin, schema);
  }
  const rawPool = new Pool({
    connectionString: runtimeUrl.href,
    max: schema === 'generated' ? 4 : schema === 'fixture_transaction' ? 2 : 1,
    connectionTimeoutMillis: 1000,
  });
  const pool = new DatabasePool(rawPool, 'mb4_runtime');
  const registry = new ScopeRegistry();
  const database = new TenantDatabase(registry);
  const runner = new PostgresTransactionRunner(pool, registry, createTestAdmissionRegistry());
  return {
    admin,
    database,
    runner,
    pool,
    runtimeUrl: runtimeUrl.href,
    close: async (): Promise<void> => {
      await pool.shutdown();
      await admin.end();
    },
  };
}

async function prepareTables(admin: Client, schema: string): Promise<void> {
  await admin.query('CREATE SCHEMA IF NOT EXISTS ' + schema);
  await admin.query(
    'CREATE TABLE IF NOT EXISTS ' +
      schema +
      '.records (tenant_id text NOT NULL, id text NOT NULL, amount bigint NOT NULL DEFAULT 0, stamp timestamptz NOT NULL DEFAULT now(), payload jsonb, PRIMARY KEY(tenant_id,id))',
  );
  await admin.query('ALTER TABLE ' + schema + '.records ENABLE ROW LEVEL SECURITY');
  await admin.query('ALTER TABLE ' + schema + '.records FORCE ROW LEVEL SECURITY');
  await admin.query('DROP POLICY IF EXISTS tenant_guard ON ' + schema + '.records');
  await admin.query(
    'CREATE POLICY tenant_guard ON ' +
      schema +
      ".records USING (tenant_id = NULLIF(current_setting('messagebox.tenant_id',true),'')) WITH CHECK (tenant_id = NULLIF(current_setting('messagebox.tenant_id',true),''))",
  );
  await admin.query('GRANT USAGE ON SCHEMA ' + schema + ' TO mb4_runtime');
  await admin.query('GRANT SELECT,INSERT,UPDATE,DELETE ON ' + schema + '.records TO mb4_runtime');
  await admin.query('TRUNCATE ' + schema + '.records');
}

async function readManifest(): Promise<{
  manifest: z.infer<typeof manifestSchema>;
  adminUrl: URL;
  runtimeUrl: URL;
}> {
  const text = await readFile(
    new URL('../../../../.cache/messagebox-v4/MB4-020/runtime-fixture.json', import.meta.url),
    'utf8',
  );
  const manifest = manifestSchema.parse(JSON.parse(text));
  const adminUrl = new URL(manifest.adminUrl);
  const runtimeUrl = new URL(manifest.runtimeUrl);
  for (const url of [adminUrl, runtimeUrl]) {
    if (
      url.hostname !== '127.0.0.1' ||
      url.port !== '15433' ||
      url.pathname !== '/' + manifest.database
    )
      throw new Error('Invalid synthetic fixture target');
  }
  if (runtimeUrl.username !== 'mb4_runtime' || adminUrl.username !== 'mb4_fixture_admin')
    throw new Error('Invalid fixture roles');
  return { manifest, adminUrl, runtimeUrl };
}

async function verifySuccessorManifest(manifest: z.infer<typeof manifestSchema>): Promise<void> {
  const inventory = z
    .object({ batch: z.string() })
    .parse(
      JSON.parse(
        await readFile(
          new URL('../../../../scripts/database/security-inventory.json', import.meta.url),
          'utf8',
        ),
      ),
    );
  if (!isSuccessorPolicyBatch(inventory.batch) && !isSuccessorPolicyBatch(manifest.generatedBatch))
    return;
  if (manifest.generatedBatch !== inventory.batch)
    throw new Error('Successor database requires an exact generated fixture');
  const { manifest: admitted } = await admittedPolicyReceipt();
  if (
    admitted.generatedBatch !== manifest.generatedBatch ||
    admitted.runtimeUrl !== manifest.runtimeUrl ||
    admitted.adminUrl !== manifest.adminUrl ||
    admitted.runId !== manifest.runId ||
    admitted.generatedReceiptSha256 !== manifest.generatedReceiptSha256
  )
    throw new Error('Successor database manifest changed during admission');
}

async function verifyGenerated(admin: Client, receipt: string | undefined): Promise<void> {
  if (!receipt) throw new Error('Generated migrations not admitted');
  const applied = await admin.query<{ installed: string | null }>(
    "SELECT to_regclass('drizzle.__drizzle_migrations')::text AS installed",
  );
  if (!applied.rows[0]?.installed) throw new Error('Generated migrations not applied');
}
