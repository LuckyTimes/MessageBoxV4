import type { DeliveryAttemptSnapshot } from '../domain/delivery-observation.js';
import type {
  DispatchReadbackRecord,
  NativeRoute,
  SendOperation,
} from '../domain/provider-outbound.js';
import {
  isTelegramRoute,
  telegramDirectTarget,
  type TelegramAttemptOrigin,
  type TelegramSendPayload,
} from '../domain/telegram-adapter.js';
import type { LookupResult } from './provider-outbound-registration.js';

export type TelegramSendRequest = Readonly<{
  origin: TelegramAttemptOrigin;
  dispatch: Pick<
    NonNullable<DeliveryAttemptSnapshot['dispatchOrigin']>,
    'dispatchAdmissionId' | 'attemptRevision' | 'nativeTargetFingerprint' | 'payloadFingerprint'
  >;
  expectedRuntimeEpoch: string;
  payload: TelegramSendPayload;
}>;

/** Private account-bound runtime. Binding and original-attempt evidence are outside the V3 JSON. */
export abstract class TelegramOutboundRuntime {
  /** Read the connected state and current runtime epoch from the exact account route. */
  abstract observeReadiness(
    route: NativeRoute,
    operation: SendOperation,
    signal: AbortSignal,
  ): Promise<unknown>;

  /** Atomically recheck the account, epoch and native direct peer at initiation. Preserve the supplied key. */
  abstract sendOnce(
    route: NativeRoute,
    input: TelegramSendRequest,
    signal: AbortSignal,
  ): Promise<unknown>;

  /** Read only. The runtime reads the saved origin and dispatch proof independently of the response body. */
  abstract readByKey(
    route: NativeRoute,
    providerKey: string,
    signal: AbortSignal,
  ): Promise<unknown>;
}

export function matchesTelegramAttempt(
  route: NativeRoute,
  attempt: Pick<
    DeliveryAttemptSnapshot,
    'tenantId' | 'accountId' | 'accountGeneration' | 'nativeIdentityFingerprint'
  >,
): boolean {
  return (
    isTelegramRoute(route) &&
    route.tenantId === attempt.tenantId &&
    route.accountId === attempt.accountId &&
    route.accountGeneration === attempt.accountGeneration &&
    route.nativeIdentityFingerprint === attempt.nativeIdentityFingerprint
  );
}

export function matchesTelegramDispatch(
  route: NativeRoute,
  record: DispatchReadbackRecord,
): boolean {
  return (
    matchesTelegramAttempt(route, record) &&
    record.provider === 'telegram' &&
    record.chatKind === 'direct' &&
    telegramDirectTarget(record.nativeTarget) &&
    route.configVersion === record.configVersion &&
    route.resourceRevision === record.resourceRevision
  );
}

export function telegramLookupResult(
  snapshot: DeliveryAttemptSnapshot,
  externalId: string,
): LookupResult {
  return {
    status: 'observed',
    candidate: {
      snapshot,
      issuerId: 'telegram-account-ledger',
      eventId: 'accepted:' + snapshot.providerKey,
      externalId,
      outcome: 'accepted',
      failureReason: null,
      failureRetryable: false,
      deliverySupported: false,
      deliveryNote: 'delivery_unsupported',
    },
  };
}
