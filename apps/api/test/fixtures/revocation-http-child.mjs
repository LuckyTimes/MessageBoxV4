import 'reflect-metadata';
import { VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { z } from 'zod';
import { AppModule } from '../../dist/app.module.js';
import { AppConfig } from '../../dist/platform/config/app-config.js';
import { DomainExceptionFilter } from '../../dist/platform/http/errors.js';
import { StructuredLogger } from '../../dist/platform/logging/logger.js';
import { registerContactBodyParsers } from '../../dist/modules/messaging/index.js';
import { installRevocationHooks } from './revocation-http-hooks.mjs';

const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
const config = app.get(AppConfig);
const filter = app.get(DomainExceptionFilter);
const logger = app.get(StructuredLogger);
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
const hooks = installRevocationHooks(app, (message) => process.send?.(message));
const command = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('arm'),
    mode: z.enum([
      'poststate-sql',
      'audit-sql',
      'final-csrf',
      'final-expiry',
      'login-prepared',
      'login-issued',
    ]),
    tenantId: z.uuid(),
    userId: z.uuid(),
    sessionId: z.uuid(),
  }),
  z.strictObject({ type: z.literal('release') }),
]);
process.on('message', (input) => {
  const parsed = command.safeParse(input);
  if (!parsed.success) {
    process.exitCode = 1;
    process.send?.({ type: 'invalid-control' });
    return;
  }
  if (parsed.data.type === 'arm') {
    hooks.arm(parsed.data);
    process.send?.({ type: 'armed' });
  } else {
    hooks.release();
    process.send?.({ type: 'released' });
  }
});
async function close() {
  hooks.close();
  await app.close();
  process.disconnect?.();
}
process.once('SIGTERM', () => {
  void close();
});
await app.listen(0, '127.0.0.1');
process.send?.({ type: 'ready', url: await app.getUrl(), pid: process.pid });
