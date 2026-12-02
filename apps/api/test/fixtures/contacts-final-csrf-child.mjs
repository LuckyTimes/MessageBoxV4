import 'reflect-metadata';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { z } from 'zod';
import { AppModule } from '../../dist/app.module.js';
import { ConfigModule } from '../../dist/platform/config/config.module.js';
import { AppConfig } from '../../dist/platform/config/app-config.js';
import { DomainExceptionFilter } from '../../dist/platform/http/errors.js';
import { StructuredLogger } from '../../dist/platform/logging/logger.js';
import { registerContactBodyParsers } from '../../dist/modules/messaging/index.js';
import { installContactsFinalCsrfHooks } from './contacts-final-csrf-hooks.mjs';

const manifestSchema = z.object({
  marker: z.literal('messagebox-synthetic-database-v1'),
  database: z.literal('mb4_synthetic_verify'),
  runtimeUrl: z.url(),
  generatedReceiptSha256: z.string().regex(/^[a-f0-9]{64}$/),
  generatedBatch: z.string().regex(/^[0-9_]+$/),
});
const commandSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('arm'),
    tenantId: z.uuid(),
    actorId: z.uuid(),
    sessionId: z.uuid(),
  }),
  z.strictObject({ type: z.literal('release') }),
]);
let application;
let hooks;
let closing = false;

async function requireSyntheticTarget() {
  const settings = await NestFactory.createApplicationContext(ConfigModule, {
    logger: false,
    abortOnError: false,
  });
  try {
    const config = settings.get(AppConfig);
    const directory = new URL('../../../../.cache/messagebox-v4/MB4-020/', import.meta.url);
    const manifest = manifestSchema.parse(
      JSON.parse(await readFile(new URL('runtime-fixture.json', directory), 'utf8')),
    );
    const target = new URL(config.databaseUrl);
    if (
      config.nodeEnv !== 'test' ||
      target.hostname !== '127.0.0.1' ||
      target.port !== '15433' ||
      target.pathname !== '/' + manifest.database ||
      decodeURIComponent(target.username) !== 'mb4_runtime' ||
      target.href !== new URL(manifest.runtimeUrl).href
    )
      throw new Error('Unadmitted contact fixture target');
    const receipt = await readFile(
      new URL('generated-batch-' + manifest.generatedBatch + '.json', directory),
    );
    if (createHash('sha256').update(receipt).digest('hex') !== manifest.generatedReceiptSha256)
      throw new Error('Contact fixture generated receipt mismatch');
  } finally {
    await settings.close();
  }
}

async function close() {
  if (closing) return;
  closing = true;
  hooks?.close();
  try {
    await application?.close();
    process.exit(0);
  } catch {
    process.exit(1);
  }
}

async function start() {
  await requireSyntheticTarget();
  application = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  const config = application.get(AppConfig);
  const filter = application.get(DomainExceptionFilter);
  const logger = application.get(StructuredLogger);
  application.use((request, response, next) => {
    const correlationId = filter.assignCorrelation(request);
    if (request.method === 'POST' && request.url === '/api/v1/contacts')
      process.send?.({ type: 'http-correlation', correlationId });
    logger.observeHttp(response, correlationId, () => filter.errorCode(request));
    next();
  });
  application.useGlobalFilters(filter);
  application.setGlobalPrefix('api');
  application.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  application.enableCors({ origin: [...config.corsOrigins] });
  registerContactBodyParsers(application);
  hooks = installContactsFinalCsrfHooks(application, (message) => process.send?.(message));
  await application.listen(0, '127.0.0.1');
  process.send?.({ type: 'ready', url: await application.getUrl(), pid: process.pid });
}

process.on('message', (input) => {
  const parsed = commandSchema.safeParse(input);
  if (!parsed.success || !hooks || closing) {
    process.send?.({ type: 'invalid-control' });
    return;
  }
  try {
    if (parsed.data.type === 'arm') {
      hooks.arm(parsed.data);
      process.send?.({ type: 'armed' });
    } else {
      hooks.release();
      process.send?.({ type: 'released' });
    }
  } catch {
    process.send?.({ type: 'invalid-control' });
  }
});
process.once('SIGTERM', () => {
  void close();
});
process.once('disconnect', () => {
  void close();
});
start().catch(async () => {
  process.send?.({ type: 'startup-failed' });
  hooks?.close();
  await application?.close();
  process.exit(1);
});
