import type { EventCandidate, LookupCandidate } from './provider-outbound-registration.js';
import type { DeliveryAttemptSnapshot } from '../domain/delivery-observation.js';
import type {
  DispatchReadbackRecord,
  NativeRoute,
  SendOperation,
} from '../domain/provider-outbound.js';
import {
  isWhatsAppDirectPeer,
  isWhatsAppSendTarget,
  sameWhatsAppAttempt,
  sameWhatsAppBinding,
  sameWhatsAppPeer,
  whatsappBinding,
  whatsappMessageId,
  type WhatsAppCorrelation,
  type WhatsAppLedgerReadback,
  type WhatsAppReceiptReadback,
  type WhatsAppWireMessage,
} from '../domain/whatsapp-adapter.js';

export type WhatsAppNativeDispatch = Readonly<{
  route: NativeRoute;
  correlation: WhatsAppCorrelation;
  expectedRuntimeEpoch: string;
  message: WhatsAppWireMessage;
}>;

/** Private runtime seam. A legacy HTTP status or response without the durable link is insufficient. */
export interface WhatsAppOutboundRuntime {
  readiness(route: NativeRoute, operation: SendOperation, signal: AbortSignal): Promise<unknown>;
  /** Compare the live binding and epoch at initiation, and durably reserve the correlation before I/O. */
  dispatch(input: WhatsAppNativeDispatch, signal: AbortSignal): Promise<unknown>;
  /** Read the previously reserved attempt in this account. Null means no durable record. */
  byKey(
    route: NativeRoute,
    snapshot: DeliveryAttemptSnapshot,
    signal: AbortSignal,
  ): Promise<unknown>;
  ownsReceipt(reference: object): boolean;
  /** Read the authenticated journal receipt and the linked accepted send from the same account. */
  readReceipt(reference: object, signal: AbortSignal): Promise<unknown>;
}

export function whatsappCorrelation(
  route: NativeRoute,
  record: DispatchReadbackRecord,
): WhatsAppCorrelation {
  return Object.freeze({
    binding: whatsappBinding(route),
    conversationId: record.conversationId,
    messageId: record.messageId,
    attemptId: record.attemptId,
    providerKey: record.providerKey,
    payloadFingerprint: record.payloadFingerprint,
    peer: record.nativeTarget.externalConversationId,
    nativeMessageId: whatsappMessageId(record.providerKey),
  });
}

function acceptedId(readback: WhatsAppLedgerReadback): string | undefined {
  const { correlation, result, aliasProof } = readback;
  if (
    result.status !== 'accepted' ||
    result.error !== null ||
    result.idempotency_key !== correlation.providerKey ||
    correlation.nativeMessageId !== whatsappMessageId(correlation.providerKey) ||
    result.external_message_id !== correlation.nativeMessageId ||
    !sameWhatsAppPeer(
      correlation.peer,
      result.external_conversation_id,
      correlation.binding,
      aliasProof,
    )
  )
    return undefined;
  return correlation.nativeMessageId;
}

export function acceptedWhatsAppDispatch(
  expected: WhatsAppCorrelation,
  readback: WhatsAppLedgerReadback,
): string | undefined {
  const saved = readback.correlation;
  if (
    !sameWhatsAppBinding(saved.binding, expected.binding) ||
    !sameWhatsAppAttempt(saved, expected) ||
    saved.payloadFingerprint !== expected.payloadFingerprint ||
    saved.peer !== expected.peer
  )
    return undefined;
  return acceptedId(readback);
}

const acceptedEvidence = {
  issuerId: 'whatsapp',
  failureReason: null,
  failureRetryable: false,
} as const;

export function whatsappLookupCandidate(
  route: NativeRoute,
  snapshot: DeliveryAttemptSnapshot,
  readback: WhatsAppLedgerReadback,
): LookupCandidate | undefined {
  const saved = readback.correlation;
  if (
    !sameWhatsAppBinding(saved.binding, whatsappBinding(route)) ||
    !sameWhatsAppAttempt(saved, snapshot) ||
    !matchesWhatsAppDispatchProof(snapshot.dispatchOrigin, saved)
  )
    return undefined;
  const externalId = acceptedId(readback);
  if (!externalId) return undefined;
  const direct = isWhatsAppDirectPeer(saved.peer);
  return {
    ...acceptedEvidence,
    deliverySupported: direct ? true : null,
    deliveryNote: direct ? null : 'delivery_unverified',
    snapshot,
    eventId: snapshot.operationId,
    externalId,
    outcome: 'accepted',
  };
}

function matchesWhatsAppDispatchProof(
  expected: DeliveryAttemptSnapshot['dispatchOrigin'],
  saved: WhatsAppCorrelation,
): boolean {
  return (
    expected === undefined ||
    (expected.provider === 'whatsapp' &&
      isWhatsAppSendTarget(expected.nativeTarget) &&
      expected.nativeTarget.externalConversationId === saved.peer &&
      expected.payloadFingerprint === saved.payloadFingerprint)
  );
}

export function whatsappReceiptCandidate(
  event: WhatsAppReceiptReadback,
): EventCandidate | undefined {
  const { binding, ledger } = event;
  const { correlation } = ledger;
  const externalId = acceptedId(ledger);
  if (
    !externalId ||
    !isWhatsAppDirectPeer(event.peer) ||
    event.nativeMessageId !== externalId ||
    !sameWhatsAppBinding(binding, correlation.binding) ||
    !sameWhatsAppPeer(correlation.peer, event.peer, binding, event.aliasProof)
  )
    return undefined;
  return {
    ...acceptedEvidence,
    deliverySupported: true,
    deliveryNote: null,
    tenantId: binding.tenantId,
    accountId: binding.accountId,
    nativeIdentityFingerprint: binding.nativeIdentityFingerprint,
    accountGeneration: binding.accountGeneration,
    conversationId: correlation.conversationId,
    providerKey: correlation.providerKey,
    eventId: event.eventId,
    externalId,
    evidenceKind: 'provider_receipt',
    messageId: null,
    attemptId: null,
    attemptRevision: null,
    outcome: 'delivered',
  };
}
