import 'reflect-metadata';
import { AsyncLocalStorage } from 'node:async_hooks';
import { createHmac } from 'node:crypto';
import { VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../dist/app.module.js';
import { AppConfig } from '../../dist/platform/config/app-config.js';
import { DomainExceptionFilter } from '../../dist/platform/http/errors.js';
import { StructuredLogger } from '../../dist/platform/logging/logger.js';
import { canonicalIp } from '../../dist/modules/identity/infrastructure/local-login-attempt.adapter.js';
import { registerProviderReceiptBodyParser } from '../../dist/modules/provider-receipt-entrypoints/index.js';
import {
  registerOutgoingCommandBodyParser,
  registerContactBodyParsers,
} from '../../dist/modules/messaging/index.js';
import { admittedPolicyReceipt } from './user-policy-runtime-admission.mjs';
import { OutgoingNativeHooks } from './outgoing-native-hooks.mjs';

import { DeliveryNativeRaces } from './delivery-native-races.mjs';
import { DeliveryNativeControl } from './delivery-native-control.mjs';

const emit = (value) => process.send?.(value);
const requests = new AsyncLocalStorage();
let app,
  hooks,
  delivery,
  closing = false;
function observe(app, config) {
  const filter = app.get(DomainExceptionFilter),
    logger = app.get(StructuredLogger);
  app.use((request, response, next) => {
    const correlationId = filter.assignCorrelation(request);
    logger.observeHttp(response, correlationId, () => filter.errorCode(request));
    if (request.method === 'GET' && request.url === '/api/v1/auth/session') {
      const address = request.socket.remoteAddress;
      if (!address || !config.localAuthRateKey) throw new Error('Actual native IP/config absent');
      const normalized = canonicalIp(address);
      const digest = createHmac('sha256', Buffer.from(config.localAuthRateKey, 'base64url'))
        .update(JSON.stringify(['messagebox-v4/bootstrap-ip/v1', normalized]), 'utf8')
        .digest('hex');
      emit({ type: 'budget-ip', digest });
    }
    requests.run(Object.freeze({ requestId: correlationId }), next);
  });
  app.useGlobalFilters(filter);
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.enableCors({ origin: [...config.corsOrigins] });
}

let startupPhase = 'admission';
function className(value) {
  const name = typeof value === 'function' ? value.name : value;
  return typeof name === 'string' && /^[A-Z][A-Za-z0-9]{1,79}$/u.test(name) ? name : undefined;
}
function startupDiagnostic(error) {
  const locations =
    typeof error?.stack === 'string'
      ? error.stack
          .split('\n')
          .slice(1)
          .flatMap((line) => {
            const match =
              /\/workspace\/apps\/api\/(?:dist|test)\/[A-Za-z0-9_./-]+\/([a-z0-9.-]+\.(?:js|mjs|ts)):(\d+):(\d+)/u.exec(
                line,
              );
            return match ? [match[1] + ':' + match[2] + ':' + match[3]] : [];
          })
          .slice(0, 5)
      : [];
  const codes = ['ECONNREFUSED', 'ENOENT', '28P01', '42501', '42P01', '42703'];
  return {
    type: 'fatal',
    stage: 'startup',
    phase: startupPhase,
    errorClass: className(error?.constructor?.name),
    diagnosticCode: codes.includes(error?.code) ? error.code : undefined,
    dependency: className(error?.type),
    locations,
  };
}

async function start() {
  const { manifest } = await admittedPolicyReceipt();
  if (manifest.generatedBatch !== '041_001') throw new Error('Outgoing canonical batch mismatch');
  startupPhase = 'create';
  app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  startupPhase = 'config';
  const config = app.get(AppConfig);
  if (
    config.nodeEnv !== 'test' ||
    new URL(config.databaseUrl).href !== new URL(manifest.runtimeUrl).href
  )
    throw new Error('Outgoing synthetic target mismatch');
  startupPhase = 'observe';
  observe(app, config);
  startupPhase = 'parsers';
  registerProviderReceiptBodyParser(app);
  registerOutgoingCommandBodyParser(app);
  registerContactBodyParsers(app);
  startupPhase = 'hooks';
  hooks = new OutgoingNativeHooks(app, emit, requests);
  hooks.install();
  hooks.races = new DeliveryNativeRaces(hooks.trace, emit);
  hooks.races.installResponse(app);
  delivery = new DeliveryNativeControl(app, emit, hooks.races);
  delivery.install();
  startupPhase = 'listen';
  await app.listen(0, '127.0.0.1');
  emit({ type: 'ready', pid: process.pid, url: await app.getUrl() });
}
async function close() {
  if (closing) return;
  closing = true;
  try {
    hooks?.close();
    await app?.close();
    process.exit(0);
  } catch {
    process.exit(1);
  }
}
process.on('message', (input) => {
  if (!hooks || closing) {
    emit({ type: 'fatal', stage: 'unavailable' });
    return;
  }
  void (input?.type === 'delivery' ? delivery.dispatch(input) : hooks.dispatch(input)).catch(() =>
    emit({ type: 'fatal', stage: 'control' }),
  );
});
process.once('SIGTERM', () => {
  void close();
});
process.once('disconnect', () => {
  void close();
});
start().catch(async (error) => {
  closing = true;
  emit(startupDiagnostic(error));
  try {
    await app?.close();
  } finally {
    process.exit(1);
  }
});
