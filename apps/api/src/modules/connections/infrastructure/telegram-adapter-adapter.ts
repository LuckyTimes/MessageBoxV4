import type {
  CreationBinding,
  CreationLookup,
  TelegramJournalResolver,
  ProviderInboundBackend,
} from '../application/provider-inbound.facade.js';
import type { InboundOrigin } from '../domain/provider-inbound.js';
import { requestTelegramJournal } from './provider-inbound-source-validation.js';
import { z } from 'zod';
import type {
  EventResult,
  LookupResult,
  ProviderOutboundBackend,
} from '../application/provider-outbound-registration.js';
import {
  matchesTelegramAttempt,
  matchesTelegramDispatch,
  telegramLookupResult,
  type TelegramOutboundRuntime,
  type TelegramSendRequest,
} from '../application/telegram-adapter.js';
import type { DeliveryAttemptSnapshot } from '../domain/delivery-observation.js';
import type {
  BackendSendResult,
  NativeRoute,
  ProviderDispatchInvocation,
  RuntimeReadiness,
  SendOperation,
} from '../domain/provider-outbound.js';
import {
  isTelegramDirectPeer,
  isTelegramRoute,
  sameTelegramAccount,
  sameTelegramAttempt,
  telegramMessageMatchesPeer,
  telegramSendPayload,
  type TelegramAttemptOrigin,
} from '../domain/telegram-adapter.js';
import { nativeTargetFingerprint } from './provider-outbound-validation.js';

const opaque = z
  .string()
  .min(1)
  .refine((value) => value.isWellFormed() && !value.includes('\0'));
const bindingFields = {
  tenantId: z.uuid(),
  accountId: z.uuid(),
  nativeAccountId: opaque,
  nativeIdentityFingerprint: z.string().regex(/^[a-f0-9]{64}$/u),
  accountGeneration: z.int().nonnegative(),
};
const executionBinding = z.strictObject({
  ...bindingFields,
  configVersion: z.int().nonnegative(),
  resourceRevision: z.int().positive(),
});
const readinessResponse = z.strictObject({
  binding: executionBinding,
  state: z.literal('connected'),
  operation: z.enum(['message.text', 'message.document', 'message.voice']),
  runtimeEpoch: opaque,
});
const sendResponse = z.strictObject({
  binding: executionBinding,
  runtimeEpoch: opaque,
  httpStatus: z.literal(202),
  body: z.unknown(),
});
const lookupResponse = z.strictObject({
  binding: z.strictObject(bindingFields),
  origin: z.strictObject({
    conversationId: z.uuid(),
    messageId: z.uuid(),
    attemptId: z.uuid(),
    providerKey: z.uuid(),
    peerId: z.string().refine(isTelegramDirectPeer),
    chatKind: z.literal('direct'),
  }),
  dispatch: z
    .strictObject({
      dispatchAdmissionId: z.uuid(),
      attemptRevision: z.int().positive().max(Number.MAX_SAFE_INTEGER),
      nativeTargetFingerprint: z.string().regex(/^[a-f0-9]{64}$/u),
      payloadFingerprint: z.string().regex(/^[a-f0-9]{64}$/u),
    })
    .optional(),
  httpStatus: z.literal(200),
  body: z.unknown(),
});

const acceptedBody = z.strictObject({
  idempotency_key: z.string(),
  external_conversation_id: z.string(),
  external_message_id: z.string(),
  status: z.literal('accepted'),
  error: z.null(),
});

function acceptedMessage(input: unknown, expected: TelegramAttemptOrigin): string | undefined {
  const parsed = acceptedBody.safeParse(input);
  if (!parsed.success) return undefined;
  const { data } = parsed;
  return data.idempotency_key === expected.providerKey &&
    data.external_conversation_id === expected.peerId &&
    telegramMessageMatchesPeer(data.external_message_id, expected.peerId)
    ? data.external_message_id
    : undefined;
}

function sameExecutionBinding(
  route: NativeRoute,
  binding: z.infer<typeof executionBinding>,
): boolean {
  return (
    sameTelegramAccount(route, binding) &&
    route.configVersion === binding.configVersion &&
    route.resourceRevision === binding.resourceRevision
  );
}

function readSendAcceptance(
  raw: unknown,
  route: NativeRoute,
  request: TelegramSendRequest,
): string | undefined {
  const parsed = sendResponse.safeParse(raw);
  if (!parsed.success) return undefined;
  const { data } = parsed;
  return data.runtimeEpoch === request.expectedRuntimeEpoch &&
    sameExecutionBinding(route, data.binding)
    ? acceptedMessage(data.body, request.origin)
    : undefined;
}

function dispatchRequest(
  record: ProviderDispatchInvocation,
  epoch: string,
): TelegramSendRequest | undefined {
  if (nativeTargetFingerprint(record) !== record.nativeTargetFingerprint) return undefined;
  const payload = telegramSendPayload(record);
  if (!payload) return undefined;
  return {
    origin: {
      conversationId: record.conversationId,
      messageId: record.messageId,
      attemptId: record.attemptId,
      providerKey: record.providerKey,
      peerId: record.nativeTarget.externalPeerId,
      chatKind: 'direct',
    },
    dispatch: {
      dispatchAdmissionId: record.dispatchAdmissionId,
      attemptRevision: record.attemptRevision,
      nativeTargetFingerprint: record.nativeTargetFingerprint,
      payloadFingerprint: record.payloadFingerprint,
    },
    expectedRuntimeEpoch: epoch,
    payload,
  };
}

function readLookup(
  raw: unknown,
  route: NativeRoute,
  snapshot: DeliveryAttemptSnapshot,
): LookupResult {
  if (raw === null) return { status: 'not_observed', reason: 'not_found' };
  const parsed = lookupResponse.safeParse(raw);
  if (!parsed.success) return { status: 'not_observed', reason: 'invalid_response' };
  const { binding, origin, body } = parsed.data;
  if (
    !sameTelegramAccount(route, binding) ||
    !sameTelegramAttempt(origin, snapshot) ||
    !matchesTelegramDispatchProof(snapshot, parsed.data)
  )
    return { status: 'not_observed', reason: 'invalid_response' };
  const externalId = acceptedMessage(body, origin);
  return externalId
    ? telegramLookupResult(snapshot, externalId)
    : { status: 'not_observed', reason: 'ambiguous' };
}

function matchesTelegramDispatchProof(
  snapshot: DeliveryAttemptSnapshot,
  readback: z.infer<typeof lookupResponse>,
): boolean {
  const expected = snapshot.dispatchOrigin;
  if (expected === undefined) return true;
  const { origin, dispatch } = readback;
  return (
    expected.provider === 'telegram' &&
    expected.nativeTarget.chatKind === origin.chatKind &&
    expected.nativeTarget.externalConversationId === origin.peerId &&
    expected.nativeTarget.externalPeerId === origin.peerId &&
    dispatch?.dispatchAdmissionId === expected.dispatchAdmissionId &&
    dispatch.attemptRevision === expected.attemptRevision &&
    dispatch.nativeTargetFingerprint === expected.nativeTargetFingerprint &&
    dispatch.payloadFingerprint === expected.payloadFingerprint
  );
}

export class TelegramOutboundBackend implements ProviderOutboundBackend {
  readonly provider = 'telegram';
  constructor(private readonly runtime: TelegramOutboundRuntime) {}

  async checkSendReadiness(
    route: NativeRoute,
    operation: SendOperation,
    signal: AbortSignal,
  ): Promise<RuntimeReadiness> {
    const unknown = { kind: 'not_ready', reason: 'unknown' } as const;
    if (!isTelegramRoute(route)) return unknown;
    try {
      signal.throwIfAborted();
      const parsed = readinessResponse.safeParse(
        await this.runtime.observeReadiness(route, operation, signal),
      );
      signal.throwIfAborted();
      if (!parsed.success) return unknown;
      const result = parsed.data;
      return result.operation === operation && sameExecutionBinding(route, result.binding)
        ? { kind: 'ready', runtimeEpoch: result.runtimeEpoch }
        : unknown;
    } catch {
      return signal.aborted ? unknown : { kind: 'not_ready', reason: 'unavailable' };
    }
  }

  async send(
    route: NativeRoute,
    record: ProviderDispatchInvocation,
    expectedRuntimeEpoch: string,
    signal: AbortSignal,
  ): Promise<BackendSendResult> {
    const unknown = { kind: 'unknown', providerKey: record.providerKey } as const;
    if (!matchesTelegramDispatch(route, record)) return unknown;
    try {
      signal.throwIfAborted();
      const request = dispatchRequest(record, expectedRuntimeEpoch);
      if (!request) return unknown;
      const readiness = await this.checkSendReadiness(route, record.payload.operation, signal);
      signal.throwIfAborted();
      if (readiness.kind !== 'ready' || readiness.runtimeEpoch !== expectedRuntimeEpoch)
        return unknown;
      const raw = await this.runtime.sendOnce(route, request, signal);
      signal.throwIfAborted();
      const externalId = readSendAcceptance(raw, route, request);
      return externalId
        ? { kind: 'accepted', providerKey: record.providerKey, externalId }
        : unknown;
    } catch {
      return unknown;
    }
  }

  async byKey(
    route: NativeRoute,
    snapshot: DeliveryAttemptSnapshot,
    signal: AbortSignal,
  ): Promise<LookupResult> {
    if (!matchesTelegramAttempt(route, snapshot))
      return { status: 'not_observed', reason: 'invalid_response' };
    try {
      signal.throwIfAborted();
      const reply = await this.runtime.readByKey(route, snapshot.providerKey, signal);
      signal.throwIfAborted();
      return readLookup(reply, route, snapshot);
    } catch {
      return { status: 'not_observed', reason: signal.aborted ? 'cancelled' : 'unavailable' };
    }
  }

  // Telegram read ranges belong to ProviderReceiptIngress, outside delivery recovery.
  ownsEventReference(): boolean {
    return false;
  }

  verifyEvent(): Promise<EventResult> {
    return Promise.resolve({ status: 'not_observed', reason: 'unsupported' });
  }
}

// The private composition selects the current credential for each account and resource revision.
export class TelegramInboundAdapter implements ProviderInboundBackend {
  readonly provider = 'telegram';
  constructor(private readonly resolve: TelegramJournalResolver) {}

  poll(origin: InboundOrigin, cursor: string | null, signal: AbortSignal): Promise<unknown> {
    const path = cursor === null ? 'events' : 'events?cursor=' + encodeURIComponent(cursor);
    return this.request(origin, path, undefined, signal);
  }
  acknowledge(origin: InboundOrigin, cursor: string, signal: AbortSignal): Promise<unknown> {
    return this.request(origin, 'events/ack', { cursor }, signal);
  }
  creationOrder(
    binding: CreationBinding,
    lookup: CreationLookup | null,
    signal: AbortSignal,
  ): Promise<unknown> {
    const path = lookup === null ? 'creation-order/boundary' : 'creation-order/verify';
    return this.request(binding.origin, path, { binding, ...lookup }, signal);
  }
  private async request(
    origin: InboundOrigin,
    path: string,
    body: object | undefined,
    signal: AbortSignal,
  ) {
    signal.throwIfAborted();
    const entry = await this.resolve(origin, signal);
    return requestTelegramJournal(entry, origin, { path, body }, signal);
  }
}
