import 'reflect-metadata';
import { AsyncLocalStorage } from 'node:async_hooks';
import { createHmac } from 'node:crypto';
import { readFile } from 'node:fs/promises';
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
import { admittedPolicyReceipt as legacyReceipt } from './media-delivery-admission.mjs';
import { admittedPolicyReceipt } from './user-policy-runtime-admission.mjs';
import { outgoingControlledModule } from './outgoing-attachment-composition.mjs';
import { VoiceRecordingRegistration } from '../../dist/modules/media-entrypoints/application/voice-recording-registration.js';
import {
  OutgoingOperationProducer,
  OutgoingOperationResource,
} from '../../dist/modules/messaging/application/outgoing-operation-capabilities.js';
import { OutboundWorkerPump } from '../../dist/modules/messaging/infrastructure/outbound-worker-pump.js';
import { OutgoingPayloadParticipant } from '../../dist/modules/messaging/index.js';
import { VoiceRecordingPayload } from '../../dist/modules/media-entrypoints/application/voice-recording-payload.js';
import { OutgoingNativeHooks } from './outgoing-native-hooks.mjs';

const emit = (value) => process.send?.(value);
const requests = new AsyncLocalStorage();
const voiceCancelled = new Set();
let app,
  hooks,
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
  const path = new URL(
    '../../../../.cache/messagebox-v4/MB4-020/runtime-fixture.json',
    import.meta.url,
  );
  const { generatedBatch } = JSON.parse(await readFile(path, 'utf8'));
  if (generatedBatch !== '083_001' && generatedBatch !== '052_003')
    throw new Error('Outgoing canonical batch mismatch');
  const { manifest } = await (generatedBatch === '083_001'
    ? legacyReceipt()
    : admittedPolicyReceipt());
  if (manifest.generatedBatch !== generatedBatch) throw new Error('Outgoing fixture changed');
  startupPhase = 'create';
  app = await NestFactory.create(outgoingControlledModule(AppModule), {
    logger: false,
    abortOnError: false,
  });
  app.get(VoiceRecordingRegistration).onModuleInit = () => undefined;
  app.get(OutboundWorkerPump).onApplicationBootstrap = () => undefined;
  app.use((request, response, next) => {
    const prefix = '/__mb4-060/cancel/';
    if (request.method !== 'POST' || !request.url.startsWith(prefix)) return next();
    const id = request.url.slice(prefix.length);
    if (!/^[0-9a-f-]{36}$/u.test(id)) return response.status(400).end();
    voiceCancelled.add(id);
    return response.status(204).end();
  });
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
  // These controlled recordings have no provider upload. Their limits come from
  // the registered fixture participant, including its revalidation faults.
  const resources = app.get(OutgoingOperationResource);
  hooks.wrap(
    app.get(OutgoingOperationProducer),
    'operation',
    (original) => async (scope, entry) => {
      const control = hooks.payload?.control;
      const { command } = entry.staged;
      if (
        control?.subjectId !== command.subjectId ||
        command.attachmentIds.length !== 1 ||
        !['voice', 'error', 'final-error'].includes(control.mode)
      )
        return original(scope, entry);
      await resources.open(scope, entry);
      return undefined;
    },
  );
  const participant = app.get(OutgoingPayloadParticipant);
  const controlledLimits = participant.limits.bind(participant);
  const controlledAttachment = participant.attachment.bind(participant);
  const voice = new VoiceRecordingPayload({
    limits: controlledLimits,
    read: async (scope, context, id, authority) => {
      const item = await controlledAttachment(scope, context, id, authority);
      return {
        ...item,
        durationSeconds: item.durationSeconds ?? 1,
        cancelled: !item.binding && voiceCancelled.has(context.subjectId),
      };
    },
  });
  participant.attachment = voice.attachment.bind(voice);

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
  void hooks.dispatch(input).catch(() => emit({ type: 'fatal', stage: 'control' }));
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
