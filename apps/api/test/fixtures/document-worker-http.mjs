import { DocumentPayloadSource } from '../../dist/modules/media-entrypoints/application/document-payload-source.js';
import { ConnectionFacade } from '../../dist/modules/connections/index.js';
import { MessageBoxOutgoingCommandRequest } from '@app/contracts';
import { DocumentPayloadLimits } from '../../dist/modules/media-entrypoints/application/document-payload.js';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, appendFile } from 'node:fs/promises';
import {
  VoiceNormalizer,
  VoiceRecordingError,
  VoicePreparationRecovery,
  AttachmentsFacade,
} from '../../dist/modules/media/index.js';
import { DurablePrepareVoiceRecording } from '../../dist/modules/media-entrypoints/application/voice-recording-durable.js';
import { VoicePreparationStages } from '../../dist/modules/media-entrypoints/application/voice-recording-stages.js';
import {
  StoredPreparedVoiceSource,
  VoicePreparationPayloadLimits,
} from '../../dist/modules/media-entrypoints/application/voice-recording-source.js';
import { VoiceRecordingPayload } from '../../dist/modules/media-entrypoints/application/voice-recording-payload.js';
import { VoiceRecordingController } from '../../dist/modules/media-entrypoints/presentation/voice-recording.controller.js';
import { voiceAuthBinding } from '../../dist/modules/media-entrypoints/application/voice-recording-authority.js';
import { attachmentLocks } from '../../dist/modules/media-entrypoints/application/attachment-planning.js';
import { LocalMutationSessionFacade } from '../../dist/modules/identity/index.js';
import { AccessFacade } from '../../dist/modules/access/index.js';
import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';
import { mapHttpError } from '../../dist/platform/http/errors.js';
import { VoiceRecordingCancelRequest } from '@app/contracts';

async function json(request) {
  const parts = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 4096) throw new VoiceRecordingError('invalid');
    parts.push(chunk);
  }
  return JSON.parse(Buffer.concat(parts).toString('utf8'));
}
function headers(request) {
  return {
    cookie: request.headers.cookie,
    authorization: request.headers.authorization,
    origin: request.headers.origin,
    csrfToken: request.headers['x-csrf-token'],
  };
}
function input(params, body) {
  const control = VoiceRecordingCancelRequest.parse(body);
  return {
    command: {
      subjectId: params.subjectId,
      sessionId: control.session_id,
      generation: control.dialog_generation,
      assignmentVersion: control.assignment_version,
      messageId: null,
    },
    key: control.key,
    accountId: params.accountId,
    conversationId: params.conversationId,
    bytes: new Uint8Array(),
    signal: new AbortController().signal,
  };
}
export async function installVoicePreparation(app) {
  await mkdir(
    app.get((await import('../../dist/platform/config/app-config.js')).AppConfig).mediaStorageRoot,
    { recursive: true, mode: 0o700 },
  );
  const stages = app.get(VoicePreparationStages),
    normalizer = app.get(VoiceNormalizer),
    media = app.get(AttachmentsFacade);
  const service = app.get(DurablePrepareVoiceRecording),
    controller = new VoiceRecordingController(service);
  const state = { mode: 'ok', calls: 0, paused: false };
  let release;
  normalizer.normalize = async (request) => {
    state.calls++;
    if (state.mode === 'normalizer-error') throw new VoiceRecordingError('invalid');
    if (state.mode === 'pause') {
      state.paused = true;
      await new Promise((done) => {
        release = done;
      });
      state.paused = false;
    }
    return {
      kind: 'voice',
      mime: 'audio/ogg',
      durationSeconds: 1.25,
      bytes: Buffer.from(
        'OggS MB4-060 CONTROLLED NOT CODEC ' +
          createHash('sha256').update(request.bytes).digest('hex'),
      ),
    };
  };
  const originalWrite = stages.write.bind(stages);
  stages.write = async (...args) => {
    await originalWrite(...args);
    if (state.mode === 'crash-after-write') process.exit(86);
    if (state.mode === 'storage-fail' || state.mode === 'cleanup-fail')
      throw new VoiceRecordingError('unavailable');
  };
  const originalFinalize = stages.finalize.bind(stages);
  stages.finalize = async (...args) => {
    const result = await originalFinalize(...args);
    if (state.mode === 'finalize-fault') throw new VoiceRecordingError('unavailable');
    return result;
  };
  const originalCleanup = media.cleanup.bind(media);
  media.cleanup = async (...args) => {
    if (state.mode === 'cleanup-fail') throw new VoiceRecordingError('unavailable');
    return originalCleanup(...args);
  };
  app.get(VoicePreparationPayloadLimits).current = () =>
    Promise.resolve(
      state.mode === 'capability-unknown'
        ? { kind: 'unknown' }
        : { kind: 'known', textCharacters: 65536, documents: false, voice: true },
    );
  app.get(DocumentPayloadLimits).current = () =>
    Promise.resolve(
      state.mode === 'capability-unknown'
        ? { kind: 'unknown' }
        : { kind: 'known', textCharacters: 65536, documents: true, voice: false },
    );
  const originalAssociate = media.associate.bind(media);
  media.associate = async (...args) => {
    const result = await originalAssociate(...args);
    if (state.mode === 'associate-fault') throw new VoiceRecordingError('unavailable');
    return result;
  };
  async function scoped(request, params, body, work, exclusive = false) {
    const mutations = app.get(LocalMutationSessionFacade),
      transactions = app.get(TransactionRunner);
    const h = headers(request),
      discoveryIntent = await mutations.prepare(h),
      intent = await mutations.prepare(h);
    const command = input(params, body),
      binding = mutations.resolve(intent),
      proof = mutations.proof(intent);
    try {
      const accounts = exclusive
        ? []
        : await transactions.run(
            {
              admission: mutations.proof(discoveryIntent),
              operationId: '060:test-discover',
              locks: attachmentLocks(binding.tenantId, command.command, []),
            },
            (scope) => stages.authority.discover(scope, mutations.proof(discoveryIntent), command),
          );
      const locks = attachmentLocks(binding.tenantId, command.command, accounts).map((lock) =>
        exclusive && lock.rank === 10 ? { ...lock, mode: 'exclusive' } : lock,
      );
      return await transactions.run(
        { admission: proof, operationId: '060:test-owning', locks },
        async (scope) => {
          const result = await work(scope, proof, command, h);
          await mutations.revalidate(scope, intent);
          return result;
        },
      );
    } finally {
      mutations.finish(discoveryIntent);
      mutations.finish(intent);
    }
  }
  async function recover(request, params, body) {
    const recovery = app.get(VoicePreparationRecovery),
      access = app.get(AccessFacade);
    const admit = async (scope, proof) => {
      const context = await access.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
      if ((await access.currentProjection(scope, context)).role !== 'tenant_admin')
        throw new VoiceRecordingError('unavailable');
    };
    await scoped(
      request,
      params,
      body,
      async (scope, proof) => {
        await admit(scope, proof);
        return recovery.abandon(scope, params.subjectId);
      },
      true,
    );
    return scoped(
      request,
      params,
      body,
      async (scope, proof) => {
        await admit(scope, proof);
        return recovery.recover(scope, params.subjectId);
      },
      true,
    );
  }
  async function probe(request, body) {
    const command = MessageBoxOutgoingCommandRequest.parse(body.command);
    const mutations = app.get(LocalMutationSessionFacade),
      transactions = app.get(TransactionRunner);
    const intent = await mutations.prepare(headers(request)),
      proof = mutations.proof(intent);
    const binding = mutations.resolve(intent),
      source = app.get(DocumentPayloadSource);
    const domain = {
      subjectId: command.subject_id,
      accountId: command.account_id,
      conversationId: command.conversation_id,
      sessionId: command.session_id,
      expectedVersion: command.expected_version,
      expectedAssignmentVersion: command.expected_assignment_version,
      dialogGeneration: command.dialog_generation,
      idempotencyKey: command.idempotency_key,
      text: command.text,
      attachmentIds: command.attachment_ids,
      consent: null,
    };
    let captured;
    try {
      const result = await transactions.run(
        {
          admission: proof,
          operationId: '058:document-probe',
          locks: attachmentLocks(
            binding.tenantId,
            { subjectId: domain.subjectId, messageId: null },
            [domain.accountId],
          ),
        },
        async (scope) => {
          const account = await app.get(ConnectionFacade).findCurrent(scope, domain.accountId);
          if (!account) throw new VoiceRecordingError('unavailable');
          const context = {
            tenantId: binding.tenantId,
            actorId: binding.actorId,
            subjectId: domain.subjectId,
            accountId: domain.accountId,
            conversationId: domain.conversationId,
            dialogGeneration: domain.dialogGeneration,
            accountGeneration: account.accountGeneration,
            provider: account.provider,
          };
          const authority = {
            proof: body.mode === 'proof-copy' ? { ...proof } : proof,
            command: domain,
            messageId: null,
            credentialBindingHash: null,
          };
          captured = { scope, context, authority };
          if (body.mode === 'closed') return { deferred: true };
          const producer =
            body.mode === 'voice-source' ? app.get(StoredPreparedVoiceSource) : source;
          return producer.read(
            body.mode === 'scope-copy' ? { ...scope } : scope,
            context,
            domain.attachmentIds[0],
            body.mode === 'missing' ? undefined : authority,
          );
        },
      );
      if (body.mode === 'closed')
        return source.read(
          captured.scope,
          captured.context,
          domain.attachmentIds[0],
          captured.authority,
        );
      return result;
    } finally {
      mutations.finish(intent);
    }
  }
  async function handle(request, response, next) {
    if (request.url === '/__doc/probe' && request.method === 'POST') {
      response.status(200).json(await probe(request, await json(request)));
      return;
    }
    const match =
      /^\/api\/v1\/subjects\/([a-f0-9-]{36})\/voice-recordings\/([a-f0-9-]{36})\/([a-f0-9-]{36})(?:\/(cancel|payload|unbound|recover))?$/u.exec(
        request.url,
      );
    if (request.url === '/__mb4-060/mode' && request.method === 'POST') {
      const value = await json(request);
      if (
        ![
          'ok',
          'normalizer-error',
          'storage-fail',
          'cleanup-fail',
          'crash-after-write',
          'associate-fault',
          'capability-unknown',
          'finalize-fault',
          'pause',
          'drop-response',
          'release',
        ].includes(value.mode)
      )
        throw new VoiceRecordingError('invalid');
      if (value.mode === 'release') release?.();
      else state.mode = value.mode;
      response.status(200).json(state);
      return;
    }
    if (request.url === '/__mb4-060/state') {
      response.status(200).json(state);
      return;
    }
    if (!match || request.method !== 'POST') {
      next();
      return;
    }
    const params = { subjectId: match[1], accountId: match[2], conversationId: match[3] };
    let result;
    if (!match[4]) result = await controller.prepare(request, params);
    else {
      const body = await json(request);
      if (match[4] === 'cancel') result = await controller.cancel(request, params, body);
      else if (match[4] === 'recover') result = { recovered: await recover(request, params, body) };
      else
        result = await scoped(request, params, body, async (scope, proof, command, h) => {
          const source = app.get(StoredPreparedVoiceSource);
          const row = await (match[4] === 'unbound'
            ? stages.current(scope, proof, {
                input: command,
                authBindingHash: voiceAuthBinding(h.cookie),
              })
            : source.authorize(scope, proof, {
                input: command,
                authBindingHash: voiceAuthBinding(h.cookie),
              }));
          return new VoiceRecordingPayload(source).attachment(
            scope,
            {
              tenantId: row.tenantId,
              actorId: row.uploaderId,
              subjectId: row.subjectId,
              accountId: row.accountId,
              conversationId: row.conversationId,
              dialogGeneration: row.generation,
              accountGeneration: row.accountGeneration,
              provider: row.provider,
            },
            row.uploadId,
          );
        });
    }
    if (state.mode === 'drop-response' && !match[4]) {
      request.socket.destroy();
      return;
    }
    response.setHeader('Cache-Control', 'no-store');
    response.status(200).json(result);
  }
  app.use((request, response, next) => {
    void handle(request, response, next).catch((error) => {
      const locations = String(error?.stack || '')
        .split('\n')
        .flatMap((line) => {
          const found =
            /\/(?:dist|test)\/[A-Za-z0-9_./-]+\/([a-z0-9.-]+\.(?:js|mjs|ts)):(\d+):(\d+)/u.exec(
              line,
            );
          return found ? [found.slice(1, 4).join(':')] : [];
        })
        .slice(0, 8);
      void appendFile(
        '/workspace/.cache/messagebox-v4/MB4-058/document-producer-20261116/media-http-diagnostics.jsonl',
        JSON.stringify({ errorClass: error?.constructor?.name, code: error?.code, locations }) +
          '\n',
      );
      const mapped = mapHttpError(error, randomUUID());
      response.status(mapped.status).json(mapped.body);
    });
  });
}
