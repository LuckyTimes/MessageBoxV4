import { randomBytes } from 'node:crypto';
import 'reflect-metadata';
import { ConsoleLogger, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { z } from 'zod';
import { AppModule } from '../../dist/app.module.js';
import { AppConfig } from '../../dist/platform/config/app-config.js';
import { StructuredLogger } from '../../dist/platform/logging/logger.js';
import { DomainExceptionFilter } from '../../dist/platform/http/errors.js';
import { registerContactBodyParsers } from '../../dist/modules/messaging/index.js';
import { admittedPolicyReceipt } from './user-policy-runtime-admission.mjs';
import { MessageReadsHooks } from './message-reads-native-hooks.mjs';
const identity = {
  cookie: z.string(),
  tenantId: z.uuid(),
  subjectId: z.uuid(),
  accountId: z.uuid(),
};
const command = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('arm'),
    tenantId: z.uuid(),
    subjectId: z.uuid(),
    mode: z.enum([
      'pause-read',
      'pause-list',
      'fault-read',
      'pause-session',
      'pause-transfer',
      'pause-discovery',
      'drop-response',
    ]),
  }),
  z.strictObject({
    type: z.literal('hold'),
    ...identity,
    mode: z.enum(['authority', 'subject', 'account']),
  }),
  z.strictObject({ type: z.literal('release-read') }),
  z.strictObject({ type: z.literal('release-writer') }),
]);
const emit = (value) => process.send?.(value);
let app,
  hooks,
  closing = false;
async function close() {
  if (closing) return;
  closing = true;
  hooks?.releaseRead();
  hooks?.releaseWriter();
  try {
    await app?.close();
    process.exit(0);
  } catch {
    process.exit(1);
  }
}
async function start() {
  process.env.LIST_CURSOR_KEY = randomBytes(32).toString('base64url');
  const { manifest } = await admittedPolicyReceipt();
  app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  const config = app.get(AppConfig);
  if (
    config.nodeEnv !== 'test' ||
    new URL(config.databaseUrl).href !== new URL(manifest.runtimeUrl).href
  )
    throw new Error('Native target mismatch');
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
  registerContactBodyParsers(app);
  hooks = new MessageReadsHooks(app, emit);
  hooks.install();
  hooks.installResponse(app);
  await app.listen(0, '127.0.0.1');
  app.useLogger(new ConsoleLogger({ json: true }));
  emit({ type: 'ready', pid: process.pid, url: await app.getUrl() });
}
async function dispatch(input) {
  const value = command.parse(input);
  if (!app || closing) throw new Error('Native child unavailable');
  if (value.type === 'arm') {
    hooks.arm = value;
    emit({ type: 'armed' });
  } else if (value.type === 'release-read') hooks.releaseRead();
  else if (value.type === 'release-writer') hooks.releaseWriter();
  else if (value.type === 'hold') await hooks.hold(value);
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
  emit({ type: 'fatal', stage: 'startup', pid: process.pid });
  await app?.close();
  process.exit(1);
});
