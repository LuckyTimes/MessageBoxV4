import 'reflect-metadata';
import { readFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  ConnectionsModule,
  ConnectionFacade,
  ProviderAccountLifecycleFacade,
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
function locks(binding, accountId) {
  return [
    {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: binding.tenantId,
      resourceId: binding.tenantId,
      mode: 'exclusive',
    },
    {
      rank: 20,
      namespace: 'connections-account',
      tenantId: binding.tenantId,
      resourceId: accountId,
      mode: 'exclusive',
    },
  ];
}
function safeSnapshot(account, pending, database) {
  return {
    type: 'snapshot',
    pid: process.pid,
    database,
    account: {
      id: account.id,
      resourceRevision: account.resourceRevision,
      configVersion: account.configVersion,
      accountGeneration: account.accountGeneration,
      enabled: account.enabled,
      archived: account.archived,
    },
    pending: pending.map((intent) => ({
      id: intent.id,
      accountId: intent.accountId,
      accountGeneration: intent.accountGeneration,
      reason: intent.reason,
      state: intent.state,
    })),
  };
}
async function readOwned(input) {
  if (!application || closing) throw new Error('Registry child is not active');
  phase = 'read';
  const authentication = application.get(LocalAuthenticationFacade);
  const proof = await authentication.verifyCookie(input.credential);
  const binding = authentication.resolve(proof);
  const id = input.accountId.toLowerCase();
  const runner = application.get(TransactionRunner);
  const facade = application.get(ConnectionFacade);
  return runner.run(
    { admission: proof, operationId: randomUUID(), locks: locks(binding, id) },
    async (scope) => {
      const account = await facade.findAdministration(scope, proof, id);
      if (!account) throw new Error('Owned registry fixture account is missing');
      const snapshot = await application.get(ProviderAccountLifecycleFacade).open(scope, proof, id);
      const pending = snapshot ? [snapshot.intent] : [];
      const current = runner.assertActive(scope, {
        rank: 10,
        namespace: 'tenant-authority',
        tenantId: binding.tenantId,
        resourceId: binding.tenantId,
        mode: 'exclusive',
      });
      const result = await application
        .get(DATABASE)
        .resolve(scope, current)
        .execute(sql`SELECT current_database() AS name`);
      const actual = databaseName.parse(result.rows[0]);
      return safeSnapshot(account, pending, actual.name);
    },
  );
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
