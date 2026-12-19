import { createHash, randomUUID } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import type { DeliveryAttemptSnapshot } from '../domain/delivery-observation.js';
import type { DispatchReadbackRecord, NativeRoute } from '../domain/provider-outbound.js';
import type { MaxLedgerReadback } from '../domain/max-adapter.js';
import { MaxOutboundBackend, type MaxOutboundRuntime } from './max-adapter-adapter.js';
import { nativeTargetFingerprint } from './provider-outbound-validation.js';

const route: NativeRoute = {
  tenantId: randomUUID(),
  accountId: randomUUID(),
  provider: 'max',
  connectorId: 'fixture-connector',
  companyId: 'fixture-company',
  nativeAccountId: 'fixture-account',
  profile: 'fixture-profile',
  nativeIdentityFingerprint: '1'.repeat(64),
  accountGeneration: 3,
  configVersion: 4,
  resourceRevision: 5,
};
const payload = { operation: 'message.text', text: 'synthetic original' } as const;
const target = { ownUserId: '3', chats: [{ id: '6', type: 'DIALOG' }] } as const;
const runtimeEpoch = 'fixture-epoch';
const nativeTarget = {
  externalConversationId: '6',
  externalPeerId: '5',
  chatKind: 'direct',
} as const;
const fingerprintInput = { ...route, conversationId: randomUUID(), nativeTarget };
const record: DispatchReadbackRecord = {
  ...fingerprintInput,
  protocol: 'messaging-dispatch-readback-v1',
  actorId: randomUUID(),
  authorityRevision: '0'.repeat(64),
  authorityNotAfter: null,
  subjectId: randomUUID(),
  chatKind: 'direct',
  nativeTargetFingerprint: nativeTargetFingerprint(fingerprintInput),
  responsibilitySessionId: randomUUID(),
  subjectVersion: 6,
  assignmentVersion: 7,
  dialogGeneration: 8,
  outboxId: randomUUID(),
  messageId: randomUUID(),
  attemptId: randomUUID(),
  attemptRevision: 1,
  providerKey: randomUUID(),
  payloadFingerprint: createHash('sha256').update(JSON.stringify(payload)).digest('hex'),
  claimId: randomUUID(),
  claimRevision: 1,
  leaseExpiresAt: new Date(Date.now() + 30000).toISOString(),
  attemptState: 'sending',
  dispatchAdmissionId: randomUUID(),
  payload,
};
function recoverySnapshot(): DeliveryAttemptSnapshot {
  const {
    tenantId,
    actorId,
    subjectId,
    accountId,
    conversationId,
    messageId,
    attemptId,
    providerKey,
    nativeIdentityFingerprint,
    accountGeneration,
    attemptRevision,
    provider,
    nativeTarget,
    nativeTargetFingerprint,
    payloadFingerprint,
    dispatchAdmissionId,
  } = record;
  return {
    tenantId,
    actorId,
    subjectId,
    accountId,
    conversationId,
    messageId,
    attemptId,
    providerKey,
    nativeIdentityFingerprint,
    accountGeneration,
    attemptRevision: attemptRevision + 1,
    operationId: randomUUID(),
    purpose: 'reconcile',
    commandKey: null,
    dispatchOrigin: {
      provider,
      nativeTarget,
      nativeTargetFingerprint,
      payloadFingerprint,
      dispatchAdmissionId,
      attemptRevision,
    },
  };
}

it('reads the original MAX key after a lost response and repeated recovery makes no second send', async () => {
  const {
    tenantId,
    accountId,
    nativeAccountId,
    nativeIdentityFingerprint,
    accountGeneration,
    configVersion,
    resourceRevision,
  } = route;
  const account = {
    tenantId,
    accountId,
    nativeAccountId,
    nativeIdentityFingerprint,
    accountGeneration,
  };
  const runtimeScope = { ...account, configVersion, resourceRevision };
  let saved: MaxLedgerReadback | null = null;
  const sendOnce = vi.fn<MaxOutboundRuntime['sendOnce']>((_route, { origin }) => {
    saved = {
      origin,
      target,
      cid: '11',
      keysForCid: [origin.providerKey],
      evidence: [
        {
          source: 'msg_send',
          nativeAccountId,
          chatId: '6',
          peerId: '5',
          cid: '11',
          externalMessageId: '19',
        },
      ],
    };
    return Promise.reject(new Error('Synthetic loss after ledger commit'));
  });
  const readByKey = vi.fn<MaxOutboundRuntime['readByKey']>((_route, key) =>
    Promise.resolve(saved?.origin.providerKey === key ? saved : null),
  );
  const runtime: MaxOutboundRuntime = {
    readReadiness: (_route, operation) =>
      Promise.resolve({ ...runtimeScope, operation, kind: 'ready', runtimeEpoch }),
    readChat: () => Promise.resolve({ ...runtimeScope, ...target, runtimeEpoch }),
    sendOnce,
    readByKey,
  };
  const signal = new AbortController().signal;
  const backend = new MaxOutboundBackend(runtime);

  expect(await backend.checkSendReadiness(route, 'message.text', signal)).toEqual({
    kind: 'ready',
    runtimeEpoch,
  });
  expect(await backend.send(route, record, 'different-epoch', signal)).toMatchObject({
    kind: 'unknown',
  });
  expect(sendOnce).not.toHaveBeenCalled();
  expect(await backend.send(route, record, runtimeEpoch, signal)).toEqual({
    kind: 'unknown',
    providerKey: record.providerKey,
  });

  const restarted = new MaxOutboundBackend(runtime);
  const snapshot = recoverySnapshot();
  const recovered = await restarted.byKey(route, snapshot, signal);
  expect(recovered).toMatchObject({
    status: 'observed',
    candidate: { snapshot, externalId: '19', outcome: 'accepted' },
  });
  expect(await restarted.byKey(route, snapshot, signal)).toEqual(recovered);
  expect(
    await restarted.byKey(route, { ...snapshot, providerKey: randomUUID() }, signal),
  ).toMatchObject({
    status: 'not_observed',
    reason: 'not_found',
  });
  expect(readByKey.mock.calls.slice(0, 2).map((call) => call[1])).toEqual([
    record.providerKey,
    record.providerKey,
  ]);
  expect(sendOnce).toHaveBeenCalledTimes(1);
});
