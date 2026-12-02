import { writeFile } from 'node:fs/promises';
import 'reflect-metadata';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import { ConsoleLogger, VersioningType } from '@nestjs/common';
import { AppModule } from '../../dist/app.module.js';
import { AppConfig } from '../../dist/platform/config/app-config.js';
import { StructuredLogger } from '../../dist/platform/logging/logger.js';
import { DomainExceptionFilter } from '../../dist/platform/http/errors.js';
import { registerContactBodyParsers } from '../../dist/modules/messaging/index.js';
import { ProviderAuthRegistration } from '../../dist/modules/connections/index.js';
import { ProviderAuthScope } from '../../dist/modules/connections/application/provider-auth-scope.js';
import { ProviderAuthRepository } from '../../dist/modules/connections/application/provider-auth.js';

let app;
let startupPhase = 'idle';
let diagnosticPath;
let active = true;
const modes = new Map();
const calls = [];
const holds = new Map();
const finals = new Map();
const scopeCounts = new Map();
const graphs = new Map();
const connectedAt = new Map();
const pending = new Set();
let fault;
const emit = (value) => {
  if (process.connected) process.send(value);
};
const hash = (value) => createHash('sha256').update(value).digest('hex');
function graph(accountId) {
  let value = graphs.get(accountId);
  if (!value) {
    value = [
      'registry',
      'sdk-session',
      'ledger-ack',
      'media-recovery',
      'calls-device',
      'cutoff-stopped',
    ].map((name) => ({ name, bytes: randomBytes(24) }));
    graphs.set(accountId, value);
    connectedAt.set(accountId, new Date().toISOString());
  }
  return value;
}
async function holdEffect(accountId) {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      holds.delete(accountId);
      reject(new Error('Fixture deadline'));
    }, 20000);
    holds.set(accountId, () => {
      clearTimeout(timer);
      resolve();
    });
    emit({ event: 'held', accountId: accountId });
  });
}

async function boundary(input) {
  if (!active || input.signal.aborted) throw new Error('Boundary closed');
  const mode = modes.get(input.binding.accountId) ?? 'qr';
  calls.push({ accountId: input.binding.accountId, action: input.command.action });
  if (mode === 'hold') await holdEffect(input.binding.accountId);
  if (!active || input.signal.aborted) throw new Error('Boundary closed');
  if (mode === 'throw') throw new Error(randomBytes(30).toString('hex'));
  const identity = {
    attemptId: mode === 'stale' ? randomUUID() : input.state.attemptId,
    attemptGeneration: input.state.attemptGeneration,
  };
  if (
    mode === 'connected' ||
    mode === 'hold' ||
    input.command.action === 'password' ||
    (input.command.action === 'code' && mode !== 'password')
  ) {
    const entries = graph(input.binding.accountId);
    return {
      ...identity,
      phase: 'connected',
      expiresAt: null,
      graph: entries,
      completeGraph: mode !== 'partial',
      firstConnectedAt: connectedAt.get(input.binding.accountId),
    };
  }
  if (input.command.action === 'code' && mode === 'password')
    return {
      ...identity,
      phase: 'waiting_password',
      expiresAt: new Date(Date.now() + 30000).toISOString(),
    };
  if (mode === 'code' || mode === 'password')
    return {
      ...identity,
      phase: 'waiting_code',
      expiresAt: new Date(Date.now() + 30000).toISOString(),
    };
  return {
    ...identity,
    phase: 'waiting_qr',
    expiresAt: new Date(Date.now() + (mode === 'expired' ? -1000 : 30000)).toISOString(),
    qr: randomBytes(24).toString('hex'),
  };
}
async function inspect(input) {
  calls.push({ accountId: input.binding.accountId, action: 'recover' });
  const entries = input.store.graph.length
    ? input.store.graph
    : graphs.get(input.binding.accountId);
  const firstConnectedAt = input.state.firstConnectedAt ?? connectedAt.get(input.binding.accountId);
  const identity = {
    attemptId: input.state.attemptId,
    attemptGeneration: input.state.attemptGeneration,
  };
  if (!entries?.length || !firstConnectedAt)
    return { ...identity, phase: 'error', expiresAt: null };
  return {
    ...identity,
    phase: 'connected',
    expiresAt: null,
    graph: entries,
    completeGraph: true,
    firstConnectedAt,
  };
}
function finalBarrier(accountId) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      finals.delete(accountId);
      reject(new Error('Final fixture deadline'));
    }, 20000);
    finals.set(accountId, () => {
      clearTimeout(timer);
      resolve();
    });
    emit({ event: 'final', accountId });
  });
}
function installPrivateFixture() {
  startupPhase = 'private-registration';
  const registry = app.get(ProviderAuthRegistration);
  for (const provider of ['telegram', 'whatsapp', 'max'])
    registry.register({
      provider,
      async requireAction(binding) {
        if (!active || !binding.native.connectorId) throw new Error('Unavailable');
      },
      execute: boundary,
      inspect,
    });
  const scopes = app.get(ProviderAuthScope);
  const runScope = scopes.run.bind(scopes);
  scopes.run = async (input, work) => {
    if (modes.get(input.accountId) === 'hold') {
      const count = (scopeCounts.get(input.accountId) ?? 0) + 1;
      scopeCounts.set(input.accountId, count);
      if (count === 3) await finalBarrier(input.accountId);
    }
    if (!active) throw new Error('Fixture closed');
    return runScope(input, work);
  };
  startupPhase = 'repository-fault-hook';
  const repository = app.get(ProviderAuthRepository);
  const save = repository.save.bind(repository);
  repository.save = async (scope, state, revision) => {
    await save(scope, state, revision);
    if (fault === state.accountId && state.phase === 'connected')
      throw new Error('Injected DB transaction failure');
  };
}
function installHttpDiagnostics() {
  const filter = app.get(DomainExceptionFilter);
  const logger = app.get(StructuredLogger);
  app.use((request, response, next) => {
    const correlationId = filter.assignCorrelation(request);
    logger.observeHttp(response, correlationId, () => filter.errorCode(request));
    next();
  });
  app.useGlobalFilters(filter);
}
async function start(message) {
  diagnosticPath = message.diagnosticPath;
  const runtimeUrl = new URL(message.runtimeUrl);
  const databaseApplicationName = 'mb4-auth-' + process.pid;
  runtimeUrl.searchParams.set('application_name', databaseApplicationName);
  Object.assign(process.env, {
    NODE_ENV: 'test',
    DATABASE_URL: runtimeUrl.href,
    LOCAL_AUTH_RATE_KEY: randomBytes(32).toString('base64url'),
    LOCAL_AUTH_PUBLIC_ORIGIN: 'http://localhost',
    LIST_CURSOR_KEY: randomBytes(32).toString('base64url'),
    HISTORY_CURSOR_KEY: randomBytes(32).toString('base64url'),
    MESSAGEBOX_PROVIDER_AUTH_STORAGE_ROOT: message.privateRoot,
  });
  startupPhase = 'nest-create';
  app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  startupPhase = 'http-setup';
  installHttpDiagnostics();
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.enableCors({ origin: [...app.get(AppConfig).corsOrigins] });
  registerContactBodyParsers(app);
  installPrivateFixture();
  startupPhase = 'listen';
  await app.listen(0, '127.0.0.1');
  app.useLogger(new ConsoleLogger({ json: true }));
  return { origin: await app.getUrl(), pid: process.pid, databaseApplicationName };
}
async function command(message) {
  if (message.command === 'start') return start(message);
  if (message.command === 'mode') {
    modes.set(message.accountId, message.mode);
    scopeCounts.set(message.accountId, 0);
    return { ok: true };
  }
  if (message.command === 'release') {
    holds.get(message.accountId)?.();
    holds.delete(message.accountId);
    return { ok: true };
  }
  if (message.command === 'release-final') {
    finals.get(message.accountId)?.();
    finals.delete(message.accountId);
    return { ok: true };
  }
  if (message.command === 'fault') {
    fault = message.accountId;
    return { ok: true };
  }
  if (message.command === 'stats')
    return {
      calls: [...calls],
      graphs: [...graphs].map(([accountId, entries]) => ({
        accountId,
        entries: entries.map((e) => ({ name: e.name, sha256: hash(e.bytes) })),
      })),
    };
  if (message.command === 'stop') {
    active = false;
    for (const release of holds.values()) release();
    for (const release of finals.values()) release();
    holds.clear();
    await app?.close();
    return { stopped: true };
  }
  throw new Error('Unknown command');
}
process.on('message', (message) => {
  const work = command(message)
    .then(
      (result) => emit({ id: message.id, result }),
      async (error) => {
        if (diagnosticPath)
          await writeFile(
            diagnosticPath,
            JSON.stringify({
              phase: startupPhase,
              name: error instanceof Error ? error.name : typeof error,
              message: error instanceof Error ? error.message : 'non-error',
              stack: error instanceof Error ? error.stack : undefined,
              cause:
                error instanceof Error && error.cause instanceof Error
                  ? {
                      name: error.cause.name,
                      message: error.cause.message,
                      stack: error.cause.stack,
                    }
                  : undefined,
            }),
            { flag: 'wx', mode: 0o600 },
          );
        emit({
          id: message.id,
          error: 'FIXTURE_COMMAND_FAILED',
          failure: {
            phase: startupPhase,
            errorClass:
              error instanceof Error && /^[A-Za-z]+$/.test(error.name) ? error.name : 'Unknown',
            identifier:
              error instanceof Error
                ? (error.message.match(/dependencies of the ([A-Za-z]+)/)?.[1] ?? 'unclassified')
                : 'unclassified',
          },
        });
      },
    )
    .finally(() => pending.delete(work));
  pending.add(work);
});
process.on('disconnect', () => {
  active = false;
  for (const release of holds.values()) release();
  for (const release of finals.values()) release();
  void Promise.allSettled([...pending]).then(() => app?.close());
});
