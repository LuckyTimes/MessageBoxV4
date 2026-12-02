import { createHash } from 'node:crypto';
import { z } from 'zod';
import {
  acceptedWhatsAppDispatch,
  whatsappCorrelation,
  whatsappLookupCandidate,
  whatsappReceiptCandidate,
  type WhatsAppNativeDispatch,
  type WhatsAppOutboundRuntime,
} from '../application/whatsapp-adapter.js';
import type {
  EventResult,
  LookupResult,
  ProviderOutboundBackend,
} from '../application/provider-outbound-registration.js';
import type { ProviderInboundBackend } from '../application/provider-inbound.facade.js';
import type { DeliveryAttemptSnapshot } from '../domain/delivery-observation.js';
import type { NativeInboundEnvelope } from '../domain/provider-inbound-envelope.js';
import { ProviderInboundUnavailableError, type InboundOrigin } from '../domain/provider-inbound.js';
import {
  ProviderOutboundUnavailableError,
  type BackendSendResult,
  type DispatchReadbackRecord,
  type NativePreparedAttachment,
  type NativeRoute,
  type ProviderDispatchInvocation,
  type RuntimeReadiness,
  type SendOperation,
} from '../domain/provider-outbound.js';
import {
  isWhatsAppDirectPeer,
  isWhatsAppPeer,
  isWhatsAppSendTarget,
  sameWhatsAppBinding,
  whatsappBinding,
  type WhatsAppWireDocument,
} from '../domain/whatsapp-adapter.js';
import { deliverySchema } from './provider-inbound-schema-2.js';
import { captureCursor, captureInboundPage } from './provider-inbound-validation.js';
import { captureDispatchReadback, requireDispatchCurrent } from './provider-outbound-validation.js';

const opaque = z
  .string()
  .min(1)
  .refine((value) => value.isWellFormed() && !value.includes('\0'));
const digest = z.string().regex(/^[a-f0-9]{64}$/u);
const counter = z.int().nonnegative();
const peer = opaque.refine(isWhatsAppPeer);
const bindingSchema = z.strictObject({
  tenantId: z.uuid(),
  accountId: z.uuid(),
  connectorId: opaque,
  companyId: opaque,
  nativeAccountId: opaque,
  profile: opaque,
  nativeIdentityFingerprint: digest,
  accountGeneration: counter,
});
const proofSchema = z.strictObject({
  binding: bindingSchema,
  pn: peer,
  lid: peer,
  pnForLid: peer,
  lidForPn: peer,
});
const readinessSchema = z.strictObject({
  binding: bindingSchema,
  configVersion: counter,
  resourceRevision: counter,
  runtimeEpoch: opaque,
});
const ledgerSchema = z.strictObject({
  correlation: z.strictObject({
    binding: bindingSchema,
    conversationId: z.uuid(),
    messageId: z.uuid(),
    attemptId: z.uuid(),
    providerKey: z.uuid(),
    payloadFingerprint: digest,
    peer,
    nativeMessageId: opaque,
  }),
  result: deliverySchema,
  aliasProof: proofSchema.optional(),
});
const receiptSchema = z.strictObject({
  binding: bindingSchema,
  eventId: opaque,
  kind: z.enum(['delivered', 'read', 'read-self']),
  peer,
  nativeMessageId: opaque,
  ledger: ledgerSchema,
  aliasProof: proofSchema.optional(),
});

function isAborted(signal: AbortSignal): boolean {
  return signal.aborted;
}

function routeMatches(
  route: NativeRoute,
  origin: Pick<
    DispatchReadbackRecord,
    'tenantId' | 'accountId' | 'nativeIdentityFingerprint' | 'accountGeneration'
  >,
): boolean {
  return (
    route.provider === 'whatsapp' &&
    route.tenantId === origin.tenantId &&
    route.accountId === origin.accountId &&
    route.nativeIdentityFingerprint === origin.nativeIdentityFingerprint &&
    route.accountGeneration === origin.accountGeneration
  );
}

function documentIsCurrent(
  payload: Exclude<DispatchReadbackRecord['payload'], { operation: 'message.text' }>,
  attachment: NativePreparedAttachment,
): boolean {
  return (
    payload.attachmentId === attachment.uploadId &&
    payload.messageAttachmentId === attachment.attachmentId &&
    payload.mimeType === attachment.mimeType &&
    payload.bytes === attachment.bytes.byteLength &&
    payload.sha256 === attachment.sha256 &&
    payload.sha256 === createHash('sha256').update(attachment.bytes).digest('hex') &&
    opaque.safeParse(attachment.filename).success
  );
}

function wireDocuments(
  payload: DispatchReadbackRecord['payload'],
  attachment: NativePreparedAttachment | undefined,
): readonly WhatsAppWireDocument[] {
  if (payload.operation === 'message.text' && attachment === undefined) return [];
  if (
    payload.operation === 'message.text' ||
    !attachment ||
    !documentIsCurrent(payload, attachment)
  )
    throw new ProviderOutboundUnavailableError();
  return [
    {
      kind: payload.operation === 'message.voice' ? 'voice' : 'document',
      name: attachment.filename,
      mime_type: attachment.mimeType,
      size: attachment.bytes.byteLength,
      content_base64: Buffer.from(attachment.bytes).toString('base64'),
      ...(payload.durationSeconds === null
        ? {}
        : { duration_ms: Math.ceil(payload.durationSeconds * 1000) }),
    },
  ];
}

function nativeDispatch(
  route: NativeRoute,
  invocation: ProviderDispatchInvocation,
  expectedRuntimeEpoch: string,
): WhatsAppNativeDispatch {
  const { preparedAttachment, ...readback } = invocation;
  const record = captureDispatchReadback(readback);
  requireDispatchCurrent(record);
  if (
    record.provider !== 'whatsapp' ||
    !routeMatches(route, record) ||
    route.configVersion !== record.configVersion ||
    route.resourceRevision !== record.resourceRevision ||
    !isWhatsAppSendTarget(record.nativeTarget) ||
    !opaque.safeParse(expectedRuntimeEpoch).success
  )
    throw new ProviderOutboundUnavailableError();
  const correlation = whatsappCorrelation(route, record);
  return {
    route,
    correlation,
    expectedRuntimeEpoch,
    message: {
      idempotency_key: correlation.providerKey,
      external_conversation_id: correlation.peer,
      text: record.payload.text,
      documents: wireDocuments(record.payload, preparedAttachment),
    },
  };
}

export class WhatsAppOutboundAdapter implements ProviderOutboundBackend {
  readonly provider = 'whatsapp';

  constructor(private readonly runtime: WhatsAppOutboundRuntime) {}

  async checkSendReadiness(
    route: NativeRoute,
    operation: SendOperation,
    signal: AbortSignal,
  ): Promise<RuntimeReadiness> {
    if (route.provider !== 'whatsapp' || signal.aborted)
      return { kind: 'not_ready', reason: 'unavailable' };
    try {
      const parsed = readinessSchema.safeParse(
        await this.runtime.readiness(route, operation, signal),
      );
      if (
        isAborted(signal) ||
        !parsed.success ||
        !sameWhatsAppBinding(parsed.data.binding, whatsappBinding(route)) ||
        parsed.data.configVersion !== route.configVersion ||
        parsed.data.resourceRevision !== route.resourceRevision
      )
        return { kind: 'not_ready', reason: 'unknown' };
      return { kind: 'ready', runtimeEpoch: parsed.data.runtimeEpoch };
    } catch {
      return { kind: 'not_ready', reason: 'unavailable' };
    }
  }

  async send(
    route: NativeRoute,
    invocation: ProviderDispatchInvocation,
    expectedRuntimeEpoch: string,
    signal: AbortSignal,
  ): Promise<BackendSendResult> {
    const uncertain = { kind: 'unknown', providerKey: invocation.providerKey } as const;
    if (signal.aborted) return uncertain;
    try {
      const input = nativeDispatch(route, invocation, expectedRuntimeEpoch);
      const result = ledgerSchema.safeParse(await this.runtime.dispatch(input, signal));
      if (isAborted(signal) || !result.success) return uncertain;
      const externalId = acceptedWhatsAppDispatch(input.correlation, result.data);
      return externalId
        ? { kind: 'accepted', providerKey: input.correlation.providerKey, externalId }
        : uncertain;
    } catch {
      return uncertain;
    }
  }

  async byKey(
    route: NativeRoute,
    snapshot: DeliveryAttemptSnapshot,
    signal: AbortSignal,
  ): Promise<LookupResult> {
    if (signal.aborted) return { status: 'not_observed', reason: 'cancelled' };
    if (!routeMatches(route, snapshot))
      return { status: 'not_observed', reason: 'invalid_response' };
    try {
      const raw = await this.runtime.byKey(route, snapshot, signal);
      if (isAborted(signal)) return { status: 'not_observed', reason: 'cancelled' };
      if (raw === null) return { status: 'not_observed', reason: 'not_found' };
      const parsed = ledgerSchema.safeParse(raw);
      if (!parsed.success) return { status: 'not_observed', reason: 'invalid_response' };
      const candidate = whatsappLookupCandidate(route, snapshot, parsed.data);
      return candidate
        ? { status: 'observed', candidate }
        : { status: 'not_observed', reason: 'ambiguous' };
    } catch {
      return { status: 'not_observed', reason: 'unavailable' };
    }
  }

  ownsEventReference(reference: object): boolean {
    return this.runtime.ownsReceipt(reference);
  }

  async verifyEvent(reference: object, signal: AbortSignal): Promise<EventResult> {
    if (signal.aborted) return { status: 'not_observed', reason: 'cancelled' };
    if (!this.ownsEventReference(reference))
      return { status: 'not_observed', reason: 'unsupported' };
    try {
      const parsed = receiptSchema.safeParse(await this.runtime.readReceipt(reference, signal));
      if (isAborted(signal)) return { status: 'not_observed', reason: 'cancelled' };
      if (!parsed.success) return { status: 'not_observed', reason: 'invalid_response' };
      const candidate = whatsappReceiptCandidate(parsed.data);
      return candidate
        ? { status: 'observed', candidate }
        : { status: 'not_observed', reason: 'ambiguous' };
    } catch {
      return { status: 'not_observed', reason: 'unavailable' };
    }
  }
}

function validJournalEvent(event: NativeInboundEnvelope): boolean {
  if (event.kind === 'status') {
    const payload = event.payload;
    return (
      isWhatsAppDirectPeer(payload.external_conversation_id) &&
      payload.external_message_id !== null &&
      payload.idempotency_key === null &&
      payload.status === 'delivered' &&
      payload.error === null
    );
  }
  if (event.kind === 'history') return event.payload.state === 'partial';
  return event.kind !== 'read_receipt';
}

/** The registered MB4-048 gateway owns page admission and the commit-before-ACK fence. */
export class WhatsAppInboundAdapter implements ProviderInboundBackend {
  readonly provider = 'whatsapp';

  constructor(private readonly journal: Pick<ProviderInboundBackend, 'poll' | 'acknowledge'>) {}

  async poll(origin: InboundOrigin, cursor: string | null, signal: AbortSignal): Promise<unknown> {
    if (origin.provider !== this.provider || signal.aborted)
      throw new ProviderInboundUnavailableError();
    const requested = cursor === null ? null : captureCursor(cursor);
    const page = captureInboundPage(await this.journal.poll(origin, requested, signal), origin);
    if (isAborted(signal) || !page.items.every(validJournalEvent))
      throw new ProviderInboundUnavailableError();
    return page;
  }

  acknowledge(origin: InboundOrigin, cursor: string, signal: AbortSignal): Promise<unknown> {
    if (origin.provider !== this.provider || signal.aborted)
      throw new ProviderInboundUnavailableError();
    return this.journal.acknowledge(origin, captureCursor(cursor), signal);
  }
}
