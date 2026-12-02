import 'reflect-metadata';
import { VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { setTimeout as delay } from 'node:timers/promises';
import { z } from 'zod';
import { AppModule } from '../../dist/app.module.js';
import { AppConfig } from '../../dist/platform/config/app-config.js';
import { DomainExceptionFilter } from '../../dist/platform/http/errors.js';
import { StructuredLogger } from '../../dist/platform/logging/logger.js';
import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';
import { ProviderReceiptAuthority } from '../../dist/modules/connections/index.js';
import { registerContactBodyParsers } from '../../dist/modules/messaging/index.js';
import { registerProviderReceiptBodyParser } from '../../dist/modules/provider-receipt-entrypoints/index.js';
import { admittedPolicyReceipt } from './user-policy-runtime-admission.mjs';
import {
  ProviderReceiptNativeHooks,
  providerHookCommand,
} from './provider-receipt-native-hooks.mjs';
const proofCommand = z.strictObject({
  type: z.literal('proof'),
  mode: z.enum(['fake', 'copied', 'purpose', 'operation', 'locks', 'reuse', 'expired']),
  body: z.string().max(24000),
  headers: z.record(z.string(), z.string()),
});
const command = z.union([
  proofCommand,
  providerHookCommand,
  z.strictObject({ type: z.literal('arm-end-barrier') }),
]);
let barrierArmed = false;
const releases = new Set();
const emit = (value) => process.send?.(value);
let app,
  hooks,
  closing = false;
async function close() {
  if (closing) return;
  closing = true;
  barrierArmed = false;
  hooks?.close();
  for (const release of releases) release();
  try {
    await app?.close();
    process.exit(0);
  } catch {
    process.exit(1);
  }
}
function request(value) {
  return {
    method: 'POST',
    path: '/api/v1/internal/provider-read-receipts',
    rawHeaders: Object.entries(value.headers).flat(),
    body: Buffer.from(value.body, 'base64'),
  };
}
async function attempt(value) {
  const authority = app.get(ProviderReceiptAuthority),
    runner = app.get(TransactionRunner);
  if (value.mode === 'fake') {
    authority.plan({ tenantId: 'forged', claims: { operation: 'receipt' } });
    return;
  }
  const proof = authority.authenticate(request(value));
  if (value.mode === 'copied') {
    authority.plan({ ...proof });
    return;
  }
  const plan = authority.plan(proof);
  const execute = (operationId = plan.operationId, locks = plan.locks) =>
    runner.run({ admission: proof, operationId, locks, dbOnlyAttempts: 1 }, (scope) =>
      authority.revalidate(scope, proof, value.mode === 'purpose' ? 'scope' : 'receipt'),
    );
  if (value.mode === 'expired') {
    emit({ type: 'proof-issued' });
    const stamp = Number(value.headers['x-messagebox-receipt-timestamp']);
    const remaining = (stamp + 300) * 1000 - Date.now();
    if (remaining < 0 || remaining > 2000) throw Error('Fixture proof expiry bound');
    await delay(remaining + 60);
    authority.plan(proof);
  } else if (value.mode === 'reuse') {
    await execute();
    await execute();
  } else if (value.mode === 'operation') await execute('provider-receipt:wrong');
  else if (value.mode === 'locks') await execute(plan.operationId, plan.locks.slice(0, 2));
  else await execute();
}
async function dispatch(input) {
  const parsed = command.safeParse(input);
  if (!parsed.success || !app || closing) {
    emit({ type: 'fatal', stage: 'control' });
    return;
  }
  if (parsed.data.type === 'arm-end-barrier') {
    if (barrierArmed || releases.size) throw Error('Barrier already armed');
    barrierArmed = true;
    emit({ type: 'barrier-armed' });
    return;
  }
  if (parsed.data.type !== 'proof') {
    await hooks.dispatch(parsed.data);
    return;
  }
  try {
    await attempt(parsed.data);
    emit({ type: 'proof-result', denied: false });
  } catch (error) {
    emit({
      type: 'proof-result',
      denied: true,
      code: typeof error?.code === 'string' ? error.code : 'UNKNOWN',
    });
  }
}
function holdResponseEnd(response) {
  const original = response.end;
  response.end = function (...args) {
    response.end = original;
    if (response.statusCode !== 401) return original.apply(this, args);
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      clearTimeout(timer);
      response.off('close', release);
      releases.delete(release);
      original.apply(response, args);
      emit({ type: 'barrier-released' });
    };
    const timer = setTimeout(release, 150);
    releases.add(release);
    response.once('close', release);
    response.flushHeaders();
    return response;
  };
}
function observeStream(request, response, next) {
  const route = request.url?.split('?')[0]?.replace(/\/+$/u, '').toLowerCase();
  if (route === '/api/v1/internal/provider-read-receipts') {
    if (barrierArmed) {
      barrierArmed = false;
      holdResponseEnd(response);
    }
    const original = request.emit;
    request.emit = function (event, ...args) {
      if (event === 'error' || event === 'aborted') {
        emit({
          type: event === 'error' ? 'stream-error' : 'stream-aborted',
          event,
          code: typeof args[0]?.code === 'string' ? args[0].code : undefined,
          listeners: request.listenerCount(event),
          headersSent: response.headersSent,
          status: response.statusCode,
          rejected: response.statusCode === 401 && !request.complete,
        });
      }
      return original.call(this, event, ...args);
    };
  }
  next();
}
async function start() {
  const { manifest } = await admittedPolicyReceipt();
  app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  const config = app.get(AppConfig);
  if (
    config.nodeEnv !== 'test' ||
    new URL(config.databaseUrl).href !== new URL(manifest.runtimeUrl).href
  )
    throw Error('Native target mismatch');
  hooks = new ProviderReceiptNativeHooks(app, emit);
  hooks.install();
  const filter = app.get(DomainExceptionFilter),
    logger = app.get(StructuredLogger);
  app.use((request, response, next) => {
    const correlationId = filter.assignCorrelation(request);
    logger.observeHttp(response, correlationId, () => filter.errorCode(request));
    next();
  });
  app.useGlobalFilters(filter);
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.enableCors({ origin: [...config.corsOrigins] });
  app.use((request, response, next) => hooks.races.holder.middleware(request, response, next));
  app.use(observeStream);
  registerProviderReceiptBodyParser(app);
  registerContactBodyParsers(app);
  await app.listen(0, '127.0.0.1');
  emit({ type: 'ready', pid: process.pid, url: await app.getUrl() });
}
process.on('message', (input) => {
  void dispatch(input).catch(() => emit({ type: 'fatal', stage: 'control' }));
});
process.once('SIGTERM', () => {
  void close();
});
process.once('disconnect', () => {
  void close();
});
start().catch(async () => {
  emit({ type: 'fatal', stage: 'startup' });
  await app?.close();
  process.exit(1);
});
