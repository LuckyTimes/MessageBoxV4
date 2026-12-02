import type {
  DispatchReadbackRecord,
  NativeDispatchTarget,
  NativeRoute,
} from './provider-outbound.js';

export type MaxAccountIdentity = Pick<
  NativeRoute,
  'tenantId' | 'accountId' | 'nativeAccountId' | 'nativeIdentityFingerprint' | 'accountGeneration'
>;
export type MaxAttemptIdentity = Pick<
  DispatchReadbackRecord,
  'conversationId' | 'messageId' | 'attemptId' | 'providerKey'
>;
export type MaxAttemptOrigin = MaxAccountIdentity &
  MaxAttemptIdentity &
  Pick<DispatchReadbackRecord, 'payloadFingerprint' | 'nativeTargetFingerprint' | 'nativeTarget'>;
export type MaxChatObservation = Readonly<{
  ownUserId: string;
  chats: readonly Readonly<{ id: string; type: 'DIALOG' | 'CHAT' | 'CHANNEL' | 'UNKNOWN' }>[];
}>;
type MaxEvidenceIdentity = Readonly<{
  nativeAccountId: string;
  chatId: string;
  peerId: string;
  cid: string;
  externalMessageId: string;
}>;
export type MaxAcceptanceEvidence = MaxEvidenceIdentity &
  (Readonly<{ source: 'msg_send' }> | Readonly<{ source: 'own_echo'; senderId: string }>);
export type MaxLedgerReadback = Readonly<{
  origin: MaxAttemptOrigin;
  target: MaxChatObservation;
  cid: string;
  keysForCid: readonly string[];
  evidence: readonly MaxAcceptanceEvidence[];
}>;

export function sameMaxAccount(left: MaxAccountIdentity, right: MaxAccountIdentity): boolean {
  return (
    left.tenantId === right.tenantId &&
    left.accountId === right.accountId &&
    left.nativeAccountId === right.nativeAccountId &&
    left.nativeIdentityFingerprint === right.nativeIdentityFingerprint &&
    left.accountGeneration === right.accountGeneration
  );
}

export function sameMaxAttempt(left: MaxAttemptIdentity, right: MaxAttemptIdentity): boolean {
  return (
    left.conversationId === right.conversationId &&
    left.messageId === right.messageId &&
    left.attemptId === right.attemptId &&
    left.providerKey === right.providerKey
  );
}

export function sameMaxTarget(left: NativeDispatchTarget, right: NativeDispatchTarget): boolean {
  return (
    left.chatKind === right.chatKind &&
    left.externalConversationId === right.externalConversationId &&
    left.externalPeerId === right.externalPeerId
  );
}

export function resolveMaxTarget(
  observation: MaxChatObservation,
): NativeDispatchTarget | undefined {
  const [chat] = observation.chats;
  if (observation.chats.length !== 1 || !chat || chat.type === 'UNKNOWN') return undefined;
  if (chat.type === 'CHAT' || chat.type === 'CHANNEL')
    return {
      chatKind: chat.type === 'CHAT' ? 'group' : 'channel',
      externalConversationId: chat.id,
      externalPeerId: chat.id,
    };
  // Only a unique DIALOG from this account's cache makes the MAX XOR meaningful.
  const peer = (BigInt(chat.id) ^ BigInt(observation.ownUserId)).toString();
  if (peer === '0' || peer === observation.ownUserId) return undefined;
  return { chatKind: 'direct', externalConversationId: chat.id, externalPeerId: peer };
}

export function isExactMaxEvidence(row: MaxLedgerReadback, proof: MaxAcceptanceEvidence): boolean {
  return (
    proof.nativeAccountId === row.origin.nativeAccountId &&
    proof.chatId === row.origin.nativeTarget.externalConversationId &&
    proof.peerId === row.origin.nativeTarget.externalPeerId &&
    proof.cid === row.cid &&
    (proof.source === 'msg_send' || proof.senderId === row.target.ownUserId)
  );
}
