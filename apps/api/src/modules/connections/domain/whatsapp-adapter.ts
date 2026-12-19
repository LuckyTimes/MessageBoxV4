import { createHash } from 'node:crypto';
import type { NativeDelivery } from './provider-inbound-values-1.js';
import type { NativeDispatchTarget, NativeRoute } from './provider-outbound.js';

export type WhatsAppBinding = Readonly<
  Omit<NativeRoute, 'provider' | 'configVersion' | 'resourceRevision'>
>;

export type WhatsAppAttempt = Readonly<{
  conversationId: string;
  messageId: string;
  attemptId: string;
  providerKey: string;
}>;

export type WhatsAppCorrelation = WhatsAppAttempt &
  Readonly<{
    binding: WhatsAppBinding;
    payloadFingerprint: string;
    peer: string;
    nativeMessageId: string;
  }>;

export type WhatsAppAliasProof = Readonly<{
  binding: WhatsAppBinding;
  pn: string;
  lid: string;
  pnForLid: string;
  lidForPn: string;
}>;

export type WhatsAppLedgerReadback = Readonly<{
  correlation: WhatsAppCorrelation;
  result: NativeDelivery;
  aliasProof?: WhatsAppAliasProof;
}>;

export type WhatsAppReceiptReadback = Readonly<{
  binding: WhatsAppBinding;
  eventId: string;
  kind: 'delivered' | 'read' | 'read-self';
  peer: string;
  nativeMessageId: string;
  ledger: WhatsAppLedgerReadback;
  aliasProof?: WhatsAppAliasProof;
}>;

export type WhatsAppWireDocument = Readonly<{
  kind: 'document' | 'voice';
  name: string;
  mime_type: string;
  size: number;
  content_base64: string;
  duration_ms?: number;
}>;

export type WhatsAppWireMessage = Readonly<{
  idempotency_key: string;
  external_conversation_id: string;
  text: string | null;
  documents: readonly WhatsAppWireDocument[];
}>;

const phoneJid = /^[0-9]+@s\.whatsapp\.net$/u;
const lidJid = /^[0-9]+@lid$/u;
const groupJid = /^[0-9]+(?:-[0-9]+)?@g\.us$/u;

export function whatsappBinding(route: NativeRoute): WhatsAppBinding {
  return Object.freeze({
    tenantId: route.tenantId,
    accountId: route.accountId,
    connectorId: route.connectorId,
    companyId: route.companyId,
    nativeAccountId: route.nativeAccountId,
    profile: route.profile,
    nativeIdentityFingerprint: route.nativeIdentityFingerprint,
    accountGeneration: route.accountGeneration,
  });
}

export function sameWhatsAppBinding(left: WhatsAppBinding, right: WhatsAppBinding): boolean {
  return (
    left.tenantId === right.tenantId &&
    left.accountId === right.accountId &&
    left.connectorId === right.connectorId &&
    left.companyId === right.companyId &&
    left.nativeAccountId === right.nativeAccountId &&
    left.profile === right.profile &&
    left.nativeIdentityFingerprint === right.nativeIdentityFingerprint &&
    left.accountGeneration === right.accountGeneration
  );
}

export function sameWhatsAppAttempt(left: WhatsAppAttempt, right: WhatsAppAttempt): boolean {
  return (
    left.conversationId === right.conversationId &&
    left.messageId === right.messageId &&
    left.attemptId === right.attemptId &&
    left.providerKey === right.providerKey
  );
}

export function isWhatsAppDirectPeer(peer: string): boolean {
  return phoneJid.test(peer) || lidJid.test(peer);
}

export function isWhatsAppPeer(peer: string): boolean {
  return isWhatsAppDirectPeer(peer) || groupJid.test(peer);
}

export function isWhatsAppSendTarget(target: NativeDispatchTarget): boolean {
  const peer = target.externalConversationId;
  if (target.chatKind === 'group') return groupJid.test(peer);
  return (
    target.chatKind === 'direct' && target.externalPeerId === peer && isWhatsAppDirectPeer(peer)
  );
}

function hasReciprocalProof(binding: WhatsAppBinding, proof: WhatsAppAliasProof): boolean {
  const { pn, lid, pnForLid, lidForPn } = proof;
  return (
    sameWhatsAppBinding(binding, proof.binding) &&
    phoneJid.test(pn) &&
    lidJid.test(lid) &&
    pnForLid === pn &&
    lidForPn === lid
  );
}

export function sameWhatsAppPeer(
  original: string,
  observed: string,
  binding: WhatsAppBinding,
  proof: WhatsAppAliasProof | undefined,
): boolean {
  if (original === observed) return isWhatsAppPeer(original);
  if (!proof || !hasReciprocalProof(binding, proof)) return false;
  return (
    (original === proof.pn && observed === proof.lid) ||
    (original === proof.lid && observed === proof.pn)
  );
}

// The connector supplies this ID to HyperMeow via SendRequestExtra.ID.
export function whatsappMessageId(providerKey: string): string {
  return createHash('sha256').update(providerKey).digest('hex').slice(0, 32).toUpperCase();
}

export const maxWhatsAppCommunityChildren = 256;

export function isWhatsAppCommunityId(
  id: unknown,
  kind: 'group' | 'channel' = 'group',
): id is string {
  if (kind === 'channel') return typeof id === 'string' && /^[0-9]{1,22}@newsletter$/u.test(id);
  return typeof id === 'string' && id.length <= 128 && id.endsWith('@g.us') && groupJid.test(id);
}

export type WhatsAppCommunityTarget = Readonly<{
  route: NativeRoute & { readonly provider: 'whatsapp' };
  authorizationRevision: string;
  rootId: string;
  rootRevision: number;
}>;

export function sameWhatsAppCommunityRoute(
  expected: WhatsAppCommunityTarget['route'],
  observed: WhatsAppCommunityTarget['route'],
): boolean {
  return (
    sameWhatsAppBinding(expected, observed) &&
    expected.configVersion === observed.configVersion &&
    expected.resourceRevision === observed.resourceRevision
  );
}

export function sameWhatsAppCommunityTarget(
  expected: WhatsAppCommunityTarget,
  observed: WhatsAppCommunityTarget,
): boolean {
  return (
    sameWhatsAppCommunityRoute(expected.route, observed.route) &&
    expected.authorizationRevision === observed.authorizationRevision &&
    expected.rootId === observed.rootId &&
    expected.rootRevision === observed.rootRevision
  );
}

export type WhatsAppCommunityRoot = Readonly<{
  account: Pick<
    WhatsAppCommunityTarget['route'],
    | 'tenantId'
    | 'accountId'
    | 'provider'
    | 'accountGeneration'
    | 'configVersion'
    | 'resourceRevision'
  >;
  rootId: string;
  rootRevision: number;
}>;

export type WhatsAppCommunityJoinedChild = Readonly<{
  id: string;
  kind: 'group' | 'channel';
  title: string | null;
  link: Readonly<{ root: WhatsAppCommunityRoot; childId: string; membership: 'joined' }>;
}>;

type CommunityEvidence = Readonly<{
  schemaVersion: 1;
  root: WhatsAppCommunityRoot;
  authorizationRevision: string;
  provenance: Readonly<{
    observerId: string;
    runtimeEpoch: string;
    observationId: string;
    observationRevision: number;
  }>;
}>;

export type WhatsAppCommunityObservation =
  | (CommunityEvidence &
      Readonly<{
        status: 'complete';
        membership: 'joined';
        title: string | null;
        children: readonly WhatsAppCommunityJoinedChild[];
      }>)
  | (CommunityEvidence & Readonly<{ status: 'partial' }>)
  | Readonly<{
      schemaVersion: 1;
      status: 'unknown';
      reason: 'capability' | 'membership' | 'invalid_observation';
    }>
  | Readonly<{
      schemaVersion: 1;
      status: 'unavailable';
      reason:
        | 'authority_unavailable'
        | 'unsupported'
        | 'provider_unavailable'
        | 'cancelled'
        | 'not_joined';
    }>;

export function communityUnavailable(
  reason: Extract<WhatsAppCommunityObservation, { status: 'unavailable' }>['reason'],
): Extract<WhatsAppCommunityObservation, { status: 'unavailable' }> {
  return Object.freeze({ schemaVersion: 1, status: 'unavailable', reason });
}

export function communityUnknown(
  reason: Extract<WhatsAppCommunityObservation, { status: 'unknown' }>['reason'],
): Extract<WhatsAppCommunityObservation, { status: 'unknown' }> {
  return Object.freeze({ schemaVersion: 1, status: 'unknown', reason });
}
