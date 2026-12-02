import 'reflect-metadata';
import { once } from 'node:events';
import { promisify } from 'node:util';
import { ConsoleLogger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppConfig } from '#platform/config/app-config';
import { IntegrationEntrypointsModule } from '#modules/integration-entrypoints';
import { DialogEmbedUseCase } from './modules/integration-entrypoints/application/dialog-embed-api.js';
import { createDialogFrameValidationServer } from './modules/integration-entrypoints/presentation/dialog-frame-validation.js';

const logger = new ConsoleLogger({ json: true });

async function bootstrap(): Promise<void> {
  const context = await NestFactory.createApplicationContext(IntegrationEntrypointsModule, {
    logger: false,
    abortOnError: false,
  });
  try {
    const server = createDialogFrameValidationServer(context.get(DialogEmbedUseCase));
    await once(server.listen(context.get(AppConfig).port, '0.0.0.0'), 'listening');
    const closeServer = promisify(server.close.bind(server));

    const shutdown = (): void => {
      process.removeListener('SIGTERM', shutdown);
      process.removeListener('SIGINT', shutdown);
      void closeServer()
        .finally(() => context.close())
        .catch(() => {
          logger.error('Dialog frame validation shutdown failed.');
          process.exitCode = 1;
        });
    };
    process.once('SIGTERM', shutdown);
    process.once('SIGINT', shutdown);
  } catch (error: unknown) {
    await context.close();
    throw error;
  }
}

bootstrap().catch(() => {
  logger.error('Dialog frame validation startup failed.');
  process.exitCode = 1;
});
