import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { deliveryAttemptSnapshot } from '../application/delivery-attempt-owner.js';
import { workerDispatchRecord } from '../application/outbound-worker-record.js';
import type {
  DeliveryAttempt,
  DeliveryOrigin,
} from '../application/delivery-recovery.repository.js';
import type { DispatchReadbackRecord } from '#modules/connections';
import { restoreDelivery } from './delivery-status-query.js';

const attempt: DeliveryAttempt = {
  id: randomUUID(),
  providerKey: randomUUID(),
  status: 'sending',
  revision: 1,
  nativeIdentityFingerprint: '1'.repeat(64),
  externalId: null,
  retryable: false,
  hasConflict: false,
  failureReason: null,
  projectionDigest: null,
  deliveryNote: null,
};
const origin: DeliveryOrigin & { outboxId: string } = {
  outboxId: randomUUID(),
  tenantId: randomUUID(),
  intentId: randomUUID(),
  messageId: attempt.providerKey,
  subjectId: randomUUID(),
  accountId: randomUUID(),
  conversationId: randomUUID(),
  actorUserId: randomUUID(),
  sessionId: randomUUID(),
  originalGroupId: randomUUID(),
  subjectVersion: 4,
  assignmentVersion: 5,
  dialogGeneration: 6,
  accountGeneration: 7,
  accountConfigVersion: 8,
  consentId: null,
  consentVersion: null,
  consentAuthorityStamp: null,
  currentAttemptId: attempt.id,
  originalSessionReference: null,
};
const binding = { tenantId: origin.tenantId, actorId: origin.actorUserId };

function savedJournal(): DispatchReadbackRecord {
  const expiry = new Date(Date.now() + 30000).toISOString();
  const seed = {
    ...binding,
    accountId: origin.accountId,
    subjectId: origin.subjectId,
    messageId: origin.messageId,
    outboxId: origin.outboxId,
    reference: JSON.stringify({ expiresAt: expiry }),
    accountIds: [origin.accountId],
    attemptId: attempt.id,
  };
  return workerDispatchRecord({
    rows: {
      ...origin,
      seed,
      provider: 'max',
      externalConversationId: '37',
      externalPeerId: '38',
      chatKind: 'direct',
      text: 'synthetic',
      attachmentIds: [],
      commandKey: 'fixture-command',
      consent: null,
      configVersion: origin.accountConfigVersion,
      status: 'sending',
      committedDispatch: null,
      nativeIdentityFingerprint: attempt.nativeIdentityFingerprint,
      requestHash: '0'.repeat(64),
      claim: {
        ...seed,
        action: 'authorize_send',
        claimId: randomUUID(),
        claimRevision: 1,
        attemptRevision: attempt.revision,
        providerKey: attempt.providerKey,
        initiationCount: 1,
        claimedAt: expiry,
        leaseExpiresAt: expiry,
      },
    },
    history: {
      accountId: origin.accountId,
      provider: 'max',
      name: 'synthetic',
      nativeIdentityFingerprint: attempt.nativeIdentityFingerprint,
      configVersion: origin.accountConfigVersion,
      accountGeneration: origin.accountGeneration,
      effectiveCutoff: null,
    },
    account: {
      id: origin.accountId,
      tenantId: origin.tenantId,
      provider: 'max',
      name: 'synthetic',
      enabled: true,
      archived: false,
      resourceRevision: 1,
      configVersion: origin.accountConfigVersion,
      accountGeneration: origin.accountGeneration,
      nativeBinding: null,
      nativeConnected: true,
    },
    authorityRevision: '0'.repeat(64),
    payload: { operation: 'message.text', text: 'synthetic' },
  });
}

function snapshot(status: 'sending' | 'unknown', preparedDispatch: unknown) {
  const current = restoreDelivery([
    {
      origin,
      attempts: [{ ...attempt, status, revision: status === 'sending' ? 1 : 2 }],
      preparedDispatch,
      initiationCount: 1,
      workerBudgetAvailable: true,
    },
  ]);
  if (current === null) throw new Error('Missing fixture row');
  return deliveryAttemptSnapshot(current, binding, randomUUID(), null);
}

it.each(['sending', 'unknown'] as const)(
  'uses the committed MAX journal for %s lookup',
  (status) => {
    const journal = savedJournal();

    expect(snapshot(status, JSON.parse(JSON.stringify(journal)))).toMatchObject({
      attemptId: attempt.id,
      providerKey: attempt.providerKey,
      purpose: 'reconcile',
      dispatchOrigin: {
        provider: 'max',
        dispatchAdmissionId: journal.dispatchAdmissionId,
        nativeTarget: journal.nativeTarget,
        nativeTargetFingerprint: journal.nativeTargetFingerprint,
        payloadFingerprint: journal.payloadFingerprint,
      },
    });
  },
);

it.each(['sending', 'unknown'] as const)(
  'denies %s lookup without a matching journal',
  (status) => {
    const journal = savedJournal();

    expect(() => snapshot(status, null)).toThrow('Delivery evidence is unavailable');
    expect(() => snapshot(status, { ...journal, providerKey: randomUUID() })).toThrow(
      'Delivery evidence is unavailable',
    );
    expect(() => snapshot(status, { ...journal, actorId: randomUUID() })).toThrow(
      'Delivery evidence is unavailable',
    );
    expect(() => snapshot(status, { ...journal, payloadFingerprint: '0'.repeat(64) })).toThrow(
      'Delivery evidence is unavailable',
    );
  },
);
