import type { LookupResult } from './provider-outbound-registration.js';
import type { DeliveryAttemptSnapshot } from '../domain/delivery-observation.js';
import type {
  BackendSendResult,
  DispatchReadbackRecord,
  NativeRoute,
} from '../domain/provider-outbound.js';
import {
  isExactMaxEvidence,
  resolveMaxTarget,
  sameMaxAccount,
  sameMaxAttempt,
  sameMaxTarget,
  type MaxAttemptIdentity,
  type MaxAttemptOrigin,
  type MaxLedgerReadback,
} from '../domain/max-adapter.js';

export function maxAttemptOrigin(
  route: NativeRoute,
  record: DispatchReadbackRecord,
): MaxAttemptOrigin {
  return Object.freeze({
    tenantId: record.tenantId,
    accountId: record.accountId,
    nativeAccountId: route.nativeAccountId,
    nativeIdentityFingerprint: record.nativeIdentityFingerprint,
    accountGeneration: record.accountGeneration,
    conversationId: record.conversationId,
    messageId: record.messageId,
    attemptId: record.attemptId,
    providerKey: record.providerKey,
    payloadFingerprint: record.payloadFingerprint,
    nativeTargetFingerprint: record.nativeTargetFingerprint,
    nativeTarget: record.nativeTarget,
  });
}

export function matchesMaxLookup(
  route: NativeRoute,
  snapshot: Pick<
    DeliveryAttemptSnapshot,
    'tenantId' | 'accountId' | 'accountGeneration' | 'nativeIdentityFingerprint'
  >,
): boolean {
  return (
    route.provider === 'max' &&
    route.tenantId === snapshot.tenantId &&
    route.accountId === snapshot.accountId &&
    route.accountGeneration === snapshot.accountGeneration &&
    route.nativeIdentityFingerprint === snapshot.nativeIdentityFingerprint
  );
}

export function matchesMaxDispatch(route: NativeRoute, record: DispatchReadbackRecord): boolean {
  return (
    record.provider === 'max' &&
    record.chatKind === 'direct' &&
    record.nativeTarget.chatKind === 'direct' &&
    route.configVersion === record.configVersion &&
    route.resourceRevision === record.resourceRevision &&
    matchesMaxLookup(route, record)
  );
}

type Acceptance =
  | Readonly<{ status: 'observed'; externalId: string }>
  | Readonly<{ status: 'not_observed'; reason: 'ambiguous' | 'invalid_response' }>;

export function observeMaxAcceptance(
  route: NativeRoute,
  expected: MaxAttemptIdentity & Pick<DeliveryAttemptSnapshot, 'dispatchOrigin'>,
  row: MaxLedgerReadback,
): Acceptance {
  const target = resolveMaxTarget(row.target);
  if (
    !sameMaxAccount(row.origin, route) ||
    !matchesMaxLookupAttempt(expected, row.origin) ||
    !target ||
    !sameMaxTarget(target, row.origin.nativeTarget)
  )
    return { status: 'not_observed', reason: 'invalid_response' };
  if (row.keysForCid.length !== 1 || row.keysForCid[0] !== expected.providerKey)
    return { status: 'not_observed', reason: 'ambiguous' };
  if (!row.evidence.every((proof) => isExactMaxEvidence(row, proof)))
    return { status: 'not_observed', reason: 'invalid_response' };
  const [first] = row.evidence;
  return first && row.evidence.every((proof) => proof.externalMessageId === first.externalMessageId)
    ? { status: 'observed', externalId: first.externalMessageId }
    : { status: 'not_observed', reason: 'ambiguous' };
}

function matchesMaxLookupAttempt(
  expected: MaxAttemptIdentity & Pick<DeliveryAttemptSnapshot, 'dispatchOrigin'>,
  saved: MaxAttemptOrigin,
): boolean {
  const { dispatchOrigin } = expected;
  return (
    sameMaxAttempt(saved, expected) &&
    (dispatchOrigin === undefined ||
      (dispatchOrigin.provider === 'max' &&
        sameMaxTarget(dispatchOrigin.nativeTarget, saved.nativeTarget) &&
        dispatchOrigin.nativeTargetFingerprint === saved.nativeTargetFingerprint &&
        dispatchOrigin.payloadFingerprint === saved.payloadFingerprint))
  );
}

export function projectMaxSend(
  route: NativeRoute,
  origin: MaxAttemptOrigin,
  row: MaxLedgerReadback | undefined,
): BackendSendResult {
  const unconfirmed = { kind: 'unknown', providerKey: origin.providerKey } as const;
  if (
    row?.origin.payloadFingerprint !== origin.payloadFingerprint ||
    !sameMaxTarget(row.origin.nativeTarget, origin.nativeTarget)
  )
    return unconfirmed;
  const outcome = observeMaxAcceptance(route, origin, row);
  return outcome.status === 'observed'
    ? { kind: 'accepted', providerKey: origin.providerKey, externalId: outcome.externalId }
    : unconfirmed;
}

export function projectMaxLookup(
  snapshot: DeliveryAttemptSnapshot,
  row: MaxLedgerReadback,
  externalId: string,
): LookupResult {
  return {
    status: 'observed',
    candidate: {
      snapshot,
      issuerId: 'max-cid-ledger',
      eventId: 'accepted:' + snapshot.providerKey + ':' + row.cid,
      externalId,
      outcome: 'accepted',
      failureReason: null,
      failureRetryable: false,
      deliverySupported: false,
      deliveryNote: 'delivery_unsupported',
    },
  };
}
