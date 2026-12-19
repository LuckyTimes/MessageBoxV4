import { installVoicePreparation } from './capability-adoption-http.mjs';
import { OutboundWorkerPump } from '../../dist/modules/messaging/infrastructure/outbound-worker-pump.js';
import 'reflect-metadata';
import { StockMaxOutbound } from '../../dist/modules/connections/infrastructure/max-outbound-http.js';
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
import { admittedPolicyReceipt } from '../../../../.cache/messagebox-v4/MB4-047/worker-implementation-20261116/admission.mjs';
import { OutgoingNativeHooks } from './outgoing-native-hooks.mjs';

import { createServer } from 'node:http';
import { appendFile } from 'node:fs/promises';
import {
  ProviderDispatchFacade,
  ProviderOutboundRegistration,
} from '../../dist/modules/connections/index.js';
import { OutgoingOperationProducer } from '../../dist/modules/messaging/application/outgoing-operation-capabilities.js';
import { ProviderOperationCapabilitiesFacade } from '../../dist/modules/connections/index.js';
import { OutgoingCommandOperation } from '../../dist/modules/messaging/application/outgoing-command-operation.js';
import { OutgoingCommandPayload } from '../../dist/modules/messaging/application/outgoing-command-payload.js';
import { DatabasePool } from '../../dist/platform/database/transaction.js';
import { OutboundWorker } from '../../dist/modules/messaging/application/outbound-worker.js';
import { OutboundWorkerRepository } from '../../dist/modules/messaging/application/outbound-worker.repository.js';
import { OutboundWorkerDiscovery } from '../../dist/modules/messaging/infrastructure/outbound-worker-discovery.js';

let remoteOrigin;
let fault;
let bound = false;
let loads = 0;
let capability = { support: true, bytes: 52428800, mode: 'ok' };
let capabilityPaused = false,
  capabilityRelease;
let observations = 0;
let activeSql = new Set(),
  maxSqlAtObservation = 0;

const server = createServer(async (request, response) => {
  if (
    !request.url?.endsWith('/capabilities') ||
    request.headers.authorization !== 'Bearer worker-047-service'
  ) {
    response.writeHead(404);
    response.end();
    return;
  }
  observations++;
  maxSqlAtObservation = Math.max(maxSqlAtObservation, activeSql.size);
  if (capability.mode === 'pause') {
    capabilityPaused = true;
    await new Promise((resolve) => {
      capabilityRelease = resolve;
    });
    capabilityPaused = false;
  }
  if (capability.mode === 'error') {
    response.writeHead(503);
    response.end();
    return;
  }
  response.setHeader('Content-Type', 'application/json');
  response.end(
    JSON.stringify({
      qr_auth: null,
      resolve_phone: null,
      resolve_username: null,
      start_conversation: null,
      history: null,
      documents: true,
      delivery_receipts: true,
      read_receipts: false,
      max_document_bytes: capability.bytes,
      max_text_chars: 65536,
      allowed_mime_types: ['audio/ogg', 'application/pdf'],
      outgoing: { text: true, document: capability.support, voice: true },
    }),
  );
});
const capabilityServer = {
  origin: '',
  async start() {
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    this.origin = 'http://127.0.0.1:' + server.address().port;
  },
  close() {
    return new Promise((resolve) => server.close(resolve));
  },
};
async function controlledRequest(path, body, signal) {
  if (!remoteOrigin) throw new Error('ControlledTransportUnavailable');
  const response = await fetch(remoteOrigin + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) throw new Error('ControlledTransportFailure');
  return response.json();
}
async function bodyOf(request) {
  if (request.body !== undefined) return request.body;
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 16384) throw new Error('BodyLimit');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
function installWorker(app) {
  const checkout = DatabasePool.prototype.checkout;
  const tracked = new WeakSet();
  DatabasePool.prototype.checkout = async function (...args) {
    const result = await checkout.apply(this, args),
      client = result.client;
    if (!tracked.has(client)) {
      tracked.add(client);
      const query = client.query.bind(client);
      client.query = async (...args) => {
        const text = typeof args[0] === 'string' ? args[0] : args[0]?.text;
        const result = await query(...args);
        if (/^BEGIN/u.test(text)) activeSql.add(client);
        if (/^(COMMIT|ROLLBACK)$/u.test(text)) activeSql.delete(client);
        return result;
      };
    }
    return result;
  };
  const facade = app.get(ProviderOperationCapabilitiesFacade),
    consume = facade.consume.bind(facade);
  facade.consume = async (scope, authorization, observation) => {
    if (capability.tamper === 'authorization')
      return consume(scope, { ...authorization }, observation);
    if (capability.tamper === 'observation')
      return consume(scope, authorization, { ...observation });
    if (capability.tamper === 'scope') return consume({ ...scope }, authorization, observation);
    if (capability.tamper === 'replay') {
      await consume(scope, authorization, observation);
      return consume(scope, authorization, observation);
    }
    const result = await consume(scope, authorization, observation);
    if (capability.tamper === 'result') {
      await facade.revalidate(scope, authorization, { ...result });
    }
    return result;
  };

  for (const [owner, methods] of [
    [app.get(OutgoingCommandOperation), ['execute']],
    [app.get(OutgoingCommandPayload), ['prepare', 'revalidate', 'bind']],
    [app.get(OutgoingOperationProducer), ['load']],
    [app.get(ProviderOperationCapabilitiesFacade), ['prepare', 'consume', 'revalidate']],
  ])
    for (const method of methods) {
      const original = owner[method].bind(owner);
      owner[method] = async (...args) => {
        try {
          return await original(...args);
        } catch (error) {
          await appendFile(
            '/workspace/.cache/messagebox-v4/MB4-040/document-capability-adoption-20261117/errors.jsonl',
            JSON.stringify({
              method,
              code: error.code,
              name: error.name,
              locations: String(error.stack)
                .split('\n')
                .filter((line) => line.includes('at ') && !line.includes('node_modules'))
                .slice(0, 6),
            }) + '\n',
          );
          throw error;
        }
      };
    }

  app.getHttpAdapter().post('/__caps/config', async (request, response) => {
    const input = await bodyOf(request);
    if (input.mode === 'release') capabilityRelease?.();
    else capability = { ...capability, ...input };
    response.json({ observations, paused: capabilityPaused, maxSqlAtObservation });
  });
  app.getHttpAdapter().get('/__caps/state', (_request, response) => {
    response.json({ observations, paused: capabilityPaused, maxSqlAtObservation });
  });
  const gateway = app.get(ProviderDispatchFacade),
    dispatch = gateway.dispatch.bind(gateway);
  gateway.dispatch = async (...args) => {
    const result = await dispatch(...args);
    await appendFile(
      '/workspace/.cache/messagebox-v4/MB4-040/document-capability-adoption-20261117/document-dispatch-diagnostics.jsonl',
      JSON.stringify({ kind: result.kind, reason: result.reason ?? null }) + '\n',
    );
    return result;
  };
  app.get(OutboundWorkerPump).onApplicationBootstrap = () => undefined;
  app.get(StockMaxOutbound).onModuleInit = () => undefined;
  const registration = app.get(ProviderOutboundRegistration);
  for (const provider of ['telegram', 'whatsapp', 'max'])
    registration.register({
      provider,
      checkSendReadiness: () =>
        Promise.resolve(
          remoteOrigin && fault !== 'not-ready'
            ? { kind: 'ready', runtimeEpoch: 'worker-047-epoch' }
            : { kind: 'not_ready', reason: 'unavailable' },
        ),
      async send(route, record, epoch, signal) {
        if (epoch !== 'worker-047-epoch') throw new Error('EpochChanged');
        const result = await controlledRequest(
          '/send',
          {
            route,
            record: { ...record, preparedAttachment: undefined },
            mediaBytes: record.preparedAttachment
              ? Buffer.from(record.preparedAttachment.bytes).toString('base64')
              : null,
          },
          signal,
        );
        if (fault === 'crash-after-send') process.kill(process.pid, 'SIGKILL');
        return result;
      },
      byKey: (route, snapshot, signal) => controlledRequest('/by-key', { route, snapshot }, signal),
      ownsEventReference: () => false,
      verifyEvent: () => Promise.resolve({ status: 'not_observed', reason: 'unsupported' }),
    });
  const repository = app.get(OutboundWorkerRepository);
  const bind = repository.bind.bind(repository);
  repository.bind = async (...args) => {
    await bind(...args);
    bound = true;
  };
  const load = repository.load.bind(repository);
  repository.load = async (...args) => {
    loads++;
    if (fault === 'crash-after-claim' && loads === 2) process.kill(process.pid, 'SIGKILL');
    if (fault === 'crash-after-commit' && bound) process.kill(process.pid, 'SIGKILL');
    return load(...args);
  };
  const finish = repository.finish.bind(repository);
  repository.finish = async (...args) => {
    const result = await finish(...args);
    if (fault === 'outcome-failure') throw new Error('SyntheticOutcomeFailureAfterStagedWrite');
    return result;
  };
  app.getHttpAdapter().post('/__worker/config', async (request, response) => {
    try {
      const input = await bodyOf(request);
      const url = new URL(input.origin);
      if (url.hostname !== '127.0.0.1' || url.protocol !== 'http:')
        throw new Error('LoopbackRequired');
      remoteOrigin = url.origin;
      fault = input.fault;
      bound = false;
      loads = 0;
      response.json({ ok: true });
    } catch {
      response.status(400).json({ ok: false });
    }
  });
  app.getHttpAdapter().post('/__worker/execute', async (request, response) => {
    try {
      const input = await bodyOf(request);
      const result = await app.get(OutboundWorker).execute(input, new AbortController().signal);
      response.json({ ok: true, result });
    } catch (error) {
      response.status(409).json({
        ok: false,
        code: error.code ?? error.name,
        locations:
          typeof error.stack === 'string'
            ? error.stack
                .split('\n')
                .slice(1, 4)
                .map((x) => x.replace(/.*\/dist\//u, ''))
            : [],
      });
    }
  });
  app.getHttpAdapter().get('/__worker/pending', async (_request, response) => {
    const rows = await app.get(OutboundWorkerDiscovery).pending(new AbortController().signal);
    response.json({ count: rows.length, ids: rows.map((row) => row.outboxId) });
  });
}

const emit = (value) => process.send?.(value);
const requests = new AsyncLocalStorage();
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
  await capabilityServer.start();
  process.env['MESSAGEBOX_MEDIA_STORAGE_ROOT'] =
    '/workspace/.cache/messagebox-v4/MB4-040/document-capability-adoption-20261117/media-storage';
  process.env['MESSAGEBOX_PROVIDER_CAPABILITY_CONNECTORS'] = JSON.stringify(
    ['telegram', 'whatsapp', 'max'].map((provider) => ({
      provider,
      connectorId: 'worker-047-connector',
      companyId: 'worker-047-company',
      credentialRef: 'worker-047-ref',
      profile: 'v3:c5148946340d06c9549ea3a539daab723c88fad5:' + provider,
      origin: capabilityServer.origin,
      serviceCredential: 'worker-047-service',
    })),
  );

  const { manifest } = await admittedPolicyReceipt();
  if (manifest.generatedBatch !== '047_004') throw new Error('Outgoing canonical batch mismatch');
  startupPhase = 'create';
  const controlled = false;
  app = await NestFactory.create(AppModule, {
    logger: false,
    abortOnError: false,
  });
  await installVoicePreparation(app);
  installWorker(app);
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
  hooks = new OutgoingNativeHooks(app, emit, requests, controlled);
  hooks.install();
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
    await capabilityServer.close();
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
    await capabilityServer.close();
  } finally {
    process.exit(1);
  }
});
