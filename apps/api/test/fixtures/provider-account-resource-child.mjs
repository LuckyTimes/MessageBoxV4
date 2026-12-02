import 'reflect-metadata';
import { readFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  ConnectionsModule,
  ConnectionFacade,
  ProviderCapabilitiesFacade,
} from '../../dist/modules/connections/index.js';
import { LocalAuthenticationFacade } from '../../dist/modules/identity/index.js';
import { ConfigModule } from '../../dist/platform/config/config.module.js';
import { AppConfig } from '../../dist/platform/config/app-config.js';
import { DATABASE } from '../../dist/platform/database/transaction.js';
import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';

const control = z.discriminatedUnion('command', [
  z.strictObject({ id: z.uuid(), command: z.literal('start') }),
  z.strictObject({
    id: z.uuid(),
    command: z.literal('read'),
    credential: z.string().min(1),
    accountId: z.uuid(),
  }),
]);
const manifest = z.object({
  marker: z.literal('messagebox-synthetic-database-v1'),
  database: z.literal('mb4_synthetic_verify'),
  runtimeUrl: z.url(),
  generatedReceiptSha256: z.string().regex(/^[a-f0-9]{64}$/),
  generatedBatch: z.string().regex(/^[0-9_]+$/),
});
const databaseName = z.strictObject({ name: z.literal('mb4_synthetic_verify') });
let application;
let started = false;
let closing = false;
let phase = 'target';

async function requireGeneratedReceipt(admitted) {
  const directory = new URL('../../../../.cache/messagebox-v4/MB4-020/', import.meta.url);
  const receipt = await readFile(
    new URL('generated-batch-' + admitted.generatedBatch + '.json', directory),
  );
  if (createHash('sha256').update(receipt).digest('hex') !== admitted.generatedReceiptSha256)
    throw new Error('Registry generated receipt mismatch');
}
async function requireSyntheticTarget() {
  const settings = await NestFactory.createApplicationContext(ConfigModule, {
    logger: false,
    abortOnError: false,
  });
  try {
    const config = settings.get(AppConfig);
    const file = new URL(
      '../../../../.cache/messagebox-v4/MB4-020/runtime-fixture.json',
      import.meta.url,
    );
    const admitted = manifest.parse(JSON.parse(await readFile(file, 'utf8')));
    const target = new URL(config.databaseUrl);
    if (
      config.nodeEnv !== 'test' ||
      target.hostname !== '127.0.0.1' ||
      target.port !== '15433' ||
      target.pathname !== '/' + admitted.database ||
      decodeURIComponent(target.username) !== 'mb4_runtime' ||
      target.href !== new URL(admitted.runtimeUrl).href
    )
      throw new Error('Unadmitted registry fixture target');
    await requireGeneratedReceipt(admitted);
  } finally {
    await settings.close();
  }
}
async function start() {
  if (started || closing) throw new Error('Registry child already started');
  started = true;
  await requireSyntheticTarget();
  phase = 'composition';
  application = await NestFactory.createApplicationContext(ConnectionsModule, {
    logger: false,
    abortOnError: false,
  });
  const facade = application.get(ConnectionFacade);
  if (facade !== application.select(ConnectionsModule).get(ConnectionFacade, { strict: true }))
    throw new Error('Registry child facade identity mismatch');
  return { type: 'ready', pid: process.pid };
}
function locks(binding, accountId, mode) {
  return [
    {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: binding.tenantId,
      resourceId: binding.tenantId,
      mode,
    },
    {
      rank: 20,
      namespace: 'connections-account',
      tenantId: binding.tenantId,
      resourceId: accountId,
      mode,
    },
  ];
}
async function runOwned(input, mode, work) {
  if (!application || closing) throw new Error('Resource child is not active');
  phase = 'read';
  const auth = application.get(LocalAuthenticationFacade);
  const proof = await auth.verifyCookie(input.credential);
  const binding = auth.resolve(proof);
  const id = input.accountId.toLowerCase();
  const runner = application.get(TransactionRunner);
  return runner.run(
    { admission: proof, operationId: randomUUID(), locks: locks(binding, id, mode) },
    async (scope) => {
      const current = runner.assertActive(scope, {
        rank: 10,
        namespace: 'tenant-authority',
        tenantId: binding.tenantId,
        resourceId: binding.tenantId,
        mode,
      });
      const result = await application
        .get(DATABASE)
        .resolve(scope, current)
        .execute(sql`SELECT current_database() AS name`);
      databaseName.parse(result.rows[0]);
      return work(scope, proof, id);
    },
  );
}
async function denied(work) {
  try {
    await work();
  } catch (error) {
    if (error?.code === 'RESOURCE_UNAVAILABLE') return true;
    throw new Error('Unexpected resource denial', { cause: error });
  }
  throw new Error('Expected resource denial');
}
async function readOwned(input) {
  const capabilities = application.get(ProviderCapabilitiesFacade);
  const accounts = application.get(ConnectionFacade);
  const initial = await runOwned(input, 'shared', async (scope, proof, id) => {
    const handle = await capabilities.open(scope, proof, id);
    return { handle, resource: await capabilities.revalidate(scope, handle) };
  });
  const fresh = await runOwned(input, 'shared', async (scope, proof) => {
    const copiedRejected = await denied(() =>
      capabilities.refresh(scope, proof, { ...initial.handle }),
    );
    const handle = await capabilities.refresh(scope, proof, initial.handle);
    return { copiedRejected, resource: await capabilities.revalidate(scope, handle) };
  });
  await runOwned(input, 'exclusive', (scope, proof, id) =>
    accounts.change(scope, proof, id, {
      kind: 'rename',
      name: 'Actual compiled resource rename',
      expectedVersion: initial.resource.configVersion,
    }),
  );
  const renameRejected = await runOwned(input, 'shared', (scope, proof) =>
    denied(() => capabilities.refresh(scope, proof, initial.handle)),
  );
  const current = await runOwned(input, 'shared', (scope, proof, id) =>
    capabilities.open(scope, proof, id),
  );
  await runOwned(input, 'exclusive', (scope, proof, id) =>
    accounts.change(scope, proof, id, {
      kind: 'set_enabled',
      enabled: false,
      expectedVersion: initial.resource.configVersion + 1,
    }),
  );
  const disableRejected = await runOwned(input, 'shared', (scope, proof) =>
    denied(() => capabilities.refresh(scope, proof, current)),
  );
  return {
    type: 'snapshot',
    pid: process.pid,
    database: 'mb4_synthetic_verify',
    initial: initial.resource,
    fresh: fresh.resource,
    copiedRejected: fresh.copiedRejected,
    renameRejected,
    disableRejected,
  };
}
async function dispatch(input) {
  if (input.command === 'start') return start();
  return readOwned(input);
}
process.on('message', (message) => {
  const parsed = control.safeParse(message);
  if (!parsed.success) return;
  dispatch(parsed.data).then(
    (result) => {
      process.send?.({ id: parsed.data.id, ...result });
    },
    () => {
      process.send?.({ id: parsed.data.id, type: 'error', code: 'FIXTURE_CONTROL_FAILED', phase });
    },
  );
});
async function close() {
  if (closing) return;
  closing = true;
  try {
    await application?.close();
    process.exit(0);
  } catch {
    process.exit(1);
  }
}
process.on('SIGTERM', () => {
  void close();
});
process.on('disconnect', () => {
  void close();
});
