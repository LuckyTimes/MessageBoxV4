import 'reflect-metadata';
import { registerProviderReceiptBodyParser } from '#modules/provider-receipt-entrypoints';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { ConsoleLogger, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { registerContactBodyParsers, registerOutgoingCommandBodyParser } from '#modules/messaging';
import { AppConfig, InvalidConfigurationError } from '#platform/config/app-config';
import { DomainExceptionFilter } from '#platform/http/errors';
import { StructuredLogger } from '#platform/logging/logger';
import { AppModule } from './app.module.js';

const privateDialogPosts = new Set([
  '/api/v1/dialog-embed/sdk-launch',
  '/api/v1/dialog-embed/sdk-confirm',
  '/api/v1/dialog-embed/community/open',
]);

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  const config = app.get(AppConfig);
  const filter = app.get(DomainExceptionFilter);
  const logger = app.get(StructuredLogger);
  app.use((request: IncomingMessage, response: ServerResponse, next: () => void) => {
    const path = request.url?.split('?', 1)[0]?.toLowerCase().replace(/\/$/u, '') ?? '';
    if (request.method === 'POST' && privateDialogPosts.has(path)) {
      response.setHeader('Cache-Control', 'no-store');
      response.setHeader('Referrer-Policy', 'no-referrer');
    }
    const correlationId = filter.assignCorrelation(request);
    logger.observeHttp(response, correlationId, () => filter.errorCode(request));
    next();
  });
  app.useGlobalFilters(filter);
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.enableCors({ origin: [...config.corsOrigins] });
  registerProviderReceiptBodyParser(app);
  registerOutgoingCommandBodyParser(app);
  registerContactBodyParsers(app);
  app.enableShutdownHooks();
  try {
    await app.listen(config.port, '0.0.0.0');
  } catch (error: unknown) {
    await app.close();
    throw error;
  }
  app.useLogger(new ConsoleLogger({ json: config.nodeEnv !== 'development' }));
}

bootstrap().catch((error: unknown) => {
  const message =
    error instanceof InvalidConfigurationError ? error.message : 'API startup failed.';
  new ConsoleLogger({ json: true }).error(message);
  process.exitCode = 1;
});
