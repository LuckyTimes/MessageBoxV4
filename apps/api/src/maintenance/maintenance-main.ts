import 'reflect-metadata';
import { withStoppedInstance } from './maintenance-storage.js';
import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppConfig } from '#platform/config/app-config';
import { DATABASE, type TenantDatabase } from '#platform/database/transaction';
import {
  TransactionRunner,
  CommitUnknownError,
  type TransactionRequest,
} from '#platform/database/transaction-runner';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { LocalAuthenticationFacade } from '#modules/identity';
import { AuditAccountLogReadPort, AuditFacade } from '#modules/audit';
import {
  ConnectionFacade,
  maintenanceConnections,
  ProviderAccountLifecycleFacade,
  type MaintenanceConnections,
} from '#modules/connections';
import { AttachmentRecovery, maintenanceMedia, type MaintenanceMedia } from '#modules/media';
import { MessagingModule, maintenanceMessages, type MaintenanceMessages } from '#modules/messaging';
import { loadGrant, current, privateFile, requireProof, type Grant } from './maintenance-proof.js';
import { cleanup } from './messagebox-history-cleanup.js';
import { readTelegram } from './telegram-media-repair.js';

export type MaintenanceContext = Readonly<{
  scope: TransactionScope;
  account: Awaited<ReturnType<MaintenanceConnections['check']>>;
}>;
export type MaintenanceSession = Readonly<{
  binding: TrustedTenantBinding;
  messages: MaintenanceMessages;
  media: MaintenanceMedia;
  audit: AuditFacade;
  logs: AuditAccountLogReadPort;
  signal: AbortSignal;
  run: <T>(work: (context: MaintenanceContext) => Promise<T>) => Promise<T>;
}>;

function transaction(admission: object, grant: Grant): TransactionRequest {
  const { tenantId, operationId, accountId } = grant;
  const exclusive = 'exclusive' as const;
  const subject =
    grant.provider === 'whatsapp'
      ? [
          {
            rank: 30 as const,
            namespace: 'messaging-subject',
            resourceId: grant.subjectId,
            tenantId,
            mode: exclusive,
          },
        ]
      : [];
  return {
    admission,
    operationId,
    timeoutMs: 28000,
    lockWait: 'nowait',
    dbOnlyAttempts: 1,
    locks: [
      { rank: 10, namespace: 'tenant-authority', resourceId: tenantId, tenantId, mode: exclusive },
      {
        rank: 20,
        namespace: 'connections-account',
        resourceId: accountId,
        tenantId,
        mode: exclusive,
      },
      ...subject,
    ],
  };
}

function synthetic(config: AppConfig) {
  const url = new URL(config.databaseUrl);
  requireProof(config.nodeEnv === 'test' && config.mediaStorageRoot === '/results/media');
  requireProof(url.hostname === '127.0.0.1' && url.port === '15433' && !url.search);
  requireProof(url.username === 'mb4_runtime' && url.pathname === '/mb4_synthetic_verify');
}

async function run(app: INestApplicationContext, grant: Grant, input: Buffer) {
  synthetic(app.get(AppConfig));
  const identity = app.get(LocalAuthenticationFacade);
  const admission = await identity.verifyCookie(
    (await privateFile('/authority/session')).toString(),
  );
  const binding = identity.resolve(admission);
  requireProof(binding.tenantId === grant.tenantId && binding.actorId === grant.actorId);
  const runner = app.get(TransactionRunner);
  const database = app.get<TenantDatabase>(DATABASE);
  const connections = maintenanceConnections(
    runner,
    database,
    app.get(ConnectionFacade),
    app.get(ProviderAccountLifecycleFacade),
  );
  const request = transaction(admission, grant);
  return runner.withSessionLocks(request, async (handle) => {
    const session: MaintenanceSession = {
      binding,
      signal: handle.signal,
      audit: app.get(AuditFacade),
      logs: app.get(AuditAccountLogReadPort),
      messages: maintenanceMessages(runner, database),
      media: maintenanceMedia(runner, database, app.get(AttachmentRecovery)),
      run: (work) =>
        runner.runWithSessionLocks(handle, request, async (scope) => {
          await current(grant);
          const account = await connections.check(scope, admission, grant);
          const result = await work({ scope, account });
          await current(grant);
          runner.assertSessionActive(handle);
          return result;
        }),
    };
    return grant.provider === 'whatsapp'
      ? withStoppedInstance(grant.instance, () => cleanup(session, grant, input))
      : readTelegram(session, grant, input);
  });
}

async function readInput() {
  let bytes = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    requireProof(Buffer.isBuffer(chunk));
    bytes += chunk.length;
    requireProof(bytes <= 8192);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function main() {
  const raw = await readInput();
  const grant = await loadGrant();
  requireProof(process.argv.length === 3 && process.argv[2] === grant.provider);
  const app = await NestFactory.createApplicationContext(MessagingModule, {
    logger: false,
    abortOnError: false,
  });
  try {
    return await run(app, grant, raw);
  } finally {
    await app.close();
  }
}

try {
  const result = await main();
  process.stdout.write(JSON.stringify(result) + '\n');
  process.exitCode = result.status === 'incomplete' ? 75 : 0;
} catch (error: unknown) {
  const unknown = error instanceof CommitUnknownError;
  process.stdout.write(JSON.stringify({ status: unknown ? 'unknown' : 'refused' }) + '\n');
  process.exitCode = unknown ? 75 : 65;
}
