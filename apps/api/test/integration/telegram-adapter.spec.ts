import { randomUUID } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import type {
  DeliveryAttemptSnapshot,
  NativeRoute,
  ProviderOutboundBackend,
} from '#modules/connections';
import type { TelegramOutboundRuntime } from '../../src/modules/connections/application/telegram-adapter.js';
import { TelegramOutboundBackend } from '../../src/modules/connections/infrastructure/telegram-adapter-adapter.js';
import { nativeTargetFingerprint } from '../../src/modules/connections/infrastructure/provider-outbound-validation.js';
import { controlledBinding, recordFor } from '../fixtures/provider-outbound-record.fixture.js';

const peer = '9007199254740993';
const otherPeer = '9007199254740995';
const text = '  _plain_ **text** [x](y) 😀\n';
const epoch = 'fixture-telegram-ready';
const signal = new AbortController().signal;

function adapterFixture() {
  const actor = {
    tenantId: randomUUID(),
    actorId: randomUUID(),
    targetId: randomUUID(),
    sessionId: randomUUID(),
    membershipId: randomUUID(),
    cookie: '',
  };
  const row = {
    ...recordFor(actor, randomUUID()),
    nativeTarget: {
      externalConversationId: peer,
      externalPeerId: peer,
      chatKind: 'direct',
    } as const,
    payload: { operation: 'message.text', text } as const,
  };
  const record = { ...row, nativeTargetFingerprint: nativeTargetFingerprint(row) };
  const owner = {
    tenantId: row.tenantId,
    accountId: row.accountId,
    accountGeneration: row.accountGeneration,
    nativeIdentityFingerprint: row.nativeIdentityFingerprint,
  };
  const binding = { ...owner, nativeAccountId: row.accountId };
  const execution = {
    ...binding,
    configVersion: row.configVersion,
    resourceRevision: row.resourceRevision,
  };
  const route: NativeRoute = {
    ...execution,
    provider: 'telegram',
    connectorId: controlledBinding.connector,
    companyId: controlledBinding.company,
    profile: controlledBinding.profile,
  };
  const ids = {
    conversationId: row.conversationId,
    messageId: row.messageId,
    attemptId: row.attemptId,
    providerKey: row.providerKey,
  };
  const snapshot: DeliveryAttemptSnapshot = {
    ...owner,
    ...ids,
    actorId: actor.actorId,
    subjectId: row.subjectId,
    attemptRevision: row.attemptRevision,
    operationId: randomUUID(),
    purpose: 'reconcile',
    commandKey: null,
  };
  const body = {
    idempotency_key: row.providerKey,
    external_conversation_id: peer,
    external_message_id: peer + ':42',
    status: 'accepted',
    error: null,
  };
  const lookup = {
    binding,
    origin: { ...ids, peerId: peer, chatKind: 'direct' },
    body,
    httpStatus: 200,
  };
  const reply = { binding: execution, runtimeEpoch: epoch, body, httpStatus: 202 };
  const runtime = {
    observeReadiness: vi
      .fn<TelegramOutboundRuntime['observeReadiness']>()
      .mockImplementation((_route, operation) =>
        Promise.resolve({
          binding: execution,
          state: 'connected',
          operation,
          runtimeEpoch: epoch,
        }),
      ),
    sendOnce: vi.fn<TelegramOutboundRuntime['sendOnce']>().mockResolvedValue(reply),
    readByKey: vi.fn<TelegramOutboundRuntime['readByKey']>().mockResolvedValue(lookup),
  };
  return {
    route,
    record,
    snapshot,
    lookup,
    reply,
    runtime,
    backend: new TelegramOutboundBackend(runtime),
  };
}

it('keeps literal text and the original key in the V3 send shape', async () => {
  const { backend, route, record, runtime } = adapterFixture();
  expect(await backend.send(route, record, epoch, signal)).toMatchObject({
    kind: 'accepted',
    externalId: peer + ':42',
  });
  expect(runtime.sendOnce.mock.lastCall?.[1].payload).toEqual({
    idempotency_key: record.providerKey,
    external_conversation_id: peer,
    text,
    documents: [],
  });
});

it.each([
  {
    kind: 'document',
    operation: 'message.document',
    mimeType: 'application/pdf',
    durationSeconds: null,
  },
  { kind: 'voice', operation: 'message.voice', mimeType: 'audio/ogg', durationSeconds: 1.25 },
] as const)('preserves one $kind and its caption', async (media) => {
  const { kind, operation, mimeType, durationSeconds } = media;
  const { backend, route, record, runtime } = adapterFixture();
  const attachment = {
    uploadId: randomUUID(),
    attachmentId: randomUUID(),
    filename: kind,
    mimeType,
    sha256: '2'.repeat(64),
    bytes: Uint8Array.of(1, 2, 3),
  };
  const invocation = {
    ...record,
    preparedAttachment: attachment,
    payload: {
      operation,
      text,
      attachmentId: attachment.uploadId,
      messageAttachmentId: attachment.attachmentId,
      sha256: attachment.sha256,
      bytes: 3,
      durationSeconds,
      mimeType,
    },
  };
  expect(await backend.send(route, invocation, epoch, signal)).toMatchObject({ kind: 'accepted' });
  expect(runtime.sendOnce.mock.lastCall?.[1].payload).toMatchObject({
    text,
    documents: [{ name: kind, kind, mime_type: mimeType, size: 3, content_base64: 'AQID' }],
  });
});

it('keeps a lost reply unknown and reconciles the original key twice after reconnect', async () => {
  const { backend, route, record, snapshot, runtime } = adapterFixture();
  runtime.sendOnce.mockRejectedValueOnce(new Error('fixture reply lost'));
  expect(await backend.send(route, record, epoch, signal)).toEqual({
    kind: 'unknown',
    providerKey: record.providerKey,
  });
  const reconnected = new TelegramOutboundBackend(runtime);
  const first = await reconnected.byKey(route, snapshot, signal);
  expect(first).toMatchObject({
    candidate: { snapshot, externalId: peer + ':42', deliverySupported: false },
  });
  expect(await reconnected.byKey(route, snapshot, signal)).toEqual(first);
  expect(runtime.readByKey).toHaveBeenCalledTimes(2);
  expect(runtime.readByKey).toHaveBeenLastCalledWith(route, record.providerKey, signal);
  expect(runtime.sendOnce).toHaveBeenCalledTimes(1);
});

it.each(['tenantId', 'accountId', 'nativeAccountId'] as const)(
  'rejects a foreign %s readback',
  async (field) => {
    const { backend, route, snapshot, lookup, runtime } = adapterFixture();
    runtime.readByKey.mockResolvedValueOnce({
      ...lookup,
      binding: { ...lookup.binding, [field]: randomUUID() },
    });
    expect(await backend.byKey(route, snapshot, signal)).toMatchObject({ status: 'not_observed' });
    expect(runtime.sendOnce).not.toHaveBeenCalled();
  },
);

it.each([
  { idempotency_key: 'different-key' },
  { external_conversation_id: otherPeer, external_message_id: otherPeer + ':42' },
  { external_message_id: otherPeer + ':42' },
  { external_message_id: peer + ':2147483648' },
  { status: 'unknown', external_message_id: null },
])('keeps a mismatched V3 reply uncertain %j', async (delta) => {
  const { backend, route, snapshot, lookup, runtime } = adapterFixture();
  runtime.readByKey.mockResolvedValueOnce({ ...lookup, body: { ...lookup.body, ...delta } });
  expect(await backend.byKey(route, snapshot, signal)).toMatchObject({ status: 'not_observed' });
  expect(runtime.sendOnce).not.toHaveBeenCalled();
});

it('keeps an ambiguous by-key result uncertain', async () => {
  const { backend, route, snapshot, lookup, runtime } = adapterFixture();
  runtime.readByKey.mockResolvedValueOnce([lookup, lookup]);
  expect(await backend.byKey(route, snapshot, signal)).toMatchObject({ status: 'not_observed' });
  expect(runtime.sendOnce).not.toHaveBeenCalled();
});

it('keeps 2xx without native acceptance unknown', async () => {
  const { route, record, runtime, reply, backend } = adapterFixture();
  const registered: ProviderOutboundBackend = backend;
  expect(registered.ownsEventReference({ kind: 'read_receipt' })).toBe(false);
  runtime.sendOnce.mockResolvedValueOnce({ ...reply, body: { accepted: true } });
  expect(await backend.send(route, record, epoch, signal)).toEqual({
    kind: 'unknown',
    providerKey: record.providerKey,
  });
});

it('blocks an obsolete epoch and a non-direct or mismatched peer before send', async () => {
  const { backend, route, record, runtime } = adapterFixture();
  const other = {
    ...record,
    chatKind: 'group',
    nativeTarget: { ...record.nativeTarget, externalPeerId: otherPeer },
  } as const;
  expect(await backend.send(route, record, 'obsolete', signal)).toMatchObject({ kind: 'unknown' });
  expect(
    await backend.send(
      route,
      { ...other, nativeTargetFingerprint: nativeTargetFingerprint(other) },
      epoch,
      signal,
    ),
  ).toMatchObject({ kind: 'unknown' });
  expect(runtime.sendOnce).not.toHaveBeenCalled();
});
