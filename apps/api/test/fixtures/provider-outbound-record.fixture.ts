import { randomUUID, createHash } from 'node:crypto';
import type { DispatchReadbackRecord } from '#modules/connections';
import type { LockPlan } from '#platform/database/transaction-scope';
import type { LocalAuthScenario } from './local-auth.js';
import { nativeTargetFingerprint } from '../../src/modules/connections/infrastructure/provider-outbound-validation.js';
const profile = 'v3:c5148946340d06c9549ea3a539daab723c88fad5:telegram';
const connector = 'outbound-unit-connector';
const company = 'outbound-unit-company';
export const controlledBinding = { profile, connector, company };
export function recordFor(actor: LocalAuthScenario, accountId: string): DispatchReadbackRecord {
  const record: DispatchReadbackRecord = {
    protocol: 'messaging-dispatch-readback-v1',
    tenantId: actor.tenantId,
    actorId: actor.actorId,
    authorityRevision: 'a'.repeat(64),
    authorityNotAfter: null,
    subjectId: randomUUID(),
    conversationId: randomUUID(),
    chatKind: 'direct',
    nativeTarget: {
      externalConversationId: '-9007199254740993',
      externalPeerId: '9007199254740995',
      chatKind: 'direct',
    },
    nativeTargetFingerprint: '0'.repeat(64),
    responsibilitySessionId: randomUUID(),
    subjectVersion: 1,
    assignmentVersion: 1,
    dialogGeneration: 1,
    accountId,
    provider: 'telegram',
    nativeIdentityFingerprint: createHash('sha256')
      .update(JSON.stringify(['telegram', connector, company, accountId, profile]))
      .digest('hex'),
    accountGeneration: 1,
    configVersion: 1,
    resourceRevision: 1,
    outboxId: randomUUID(),
    messageId: randomUUID(),
    attemptId: randomUUID(),
    attemptRevision: 1,
    providerKey: randomUUID(),
    payloadFingerprint: 'b'.repeat(64),
    claimId: randomUUID(),
    claimRevision: 1,
    leaseExpiresAt: new Date(Date.now() + 60000).toISOString(),
    attemptState: 'sending',
    dispatchAdmissionId: randomUUID(),
    payload: { operation: 'message.text', text: 'literal unit text' },
  };
  return { ...record, nativeTargetFingerprint: nativeTargetFingerprint(record) };
}
export function gatewayLocks(record: DispatchReadbackRecord, write = false): LockPlan {
  const tenantId = record.tenantId;
  return [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
    {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: record.accountId,
      mode: 'shared',
    },
    {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: record.subjectId,
      mode: write ? 'exclusive' : 'shared',
    },
    {
      rank: 40,
      namespace: 'messaging-message',
      tenantId,
      resourceId: record.messageId,
      mode: write ? 'exclusive' : 'shared',
    },
    {
      rank: 50,
      namespace: 'messaging-outbox',
      tenantId,
      resourceId: record.outboxId,
      mode: 'exclusive',
    },
    {
      rank: 50,
      namespace: 'messaging-send-attempt',
      tenantId,
      resourceId: record.attemptId,
      mode: 'exclusive',
    },
  ];
}
