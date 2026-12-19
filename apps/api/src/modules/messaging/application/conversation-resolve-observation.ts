import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { MessageBoxUuid } from '@app/contracts';
import {
  resolveRefused,
  type CanonicalDirectIdentity,
  type ConversationResolveAddress,
  type ConversationResolveCapabilities,
  type ConversationResolveLookup,
  type ConversationResolveProvider,
  type ConversationResolveRefusal,
} from '../domain/conversation-resolve.js';

export function supportsResolveKind(
  route: ConversationResolveLookup['route'],
  kind: ConversationResolveAddress['kind'],
): boolean {
  return kind === 'phone' || route.account.provider === 'telegram';
}

export function admitResolveCapabilities(
  route: ConversationResolveLookup['route'],
  kind: ConversationResolveAddress['kind'],
  observed: ConversationResolveCapabilities | null,
): { status: 'ready'; runtimeEpoch: string } | ConversationResolveRefusal {
  if (
    !observed ||
    !isDeepStrictEqual(observed.account, route.account) ||
    observed.addressKind !== kind ||
    observed.readiness !== 'ready' ||
    !observed.runtimeEpoch
  )
    return resolveRefused('provider_unavailable');
  if (observed.resolve === false) return resolveRefused('unsupported_address');
  if (observed.resolve !== true || observed.startConversation !== true)
    return resolveRefused('provider_unavailable');
  return { status: 'ready', runtimeEpoch: observed.runtimeEpoch };
}

export const providerReply = z.object({
  status: z.enum(['found', 'not_found', 'unavailable', 'invalid_observation']),
});

const providerAccount = z.strictObject({
  tenantId: MessageBoxUuid,
  accountId: MessageBoxUuid,
  provider: z.enum(['telegram', 'whatsapp', 'max']),
  accountGeneration: z.int().nonnegative(),
  configVersion: z.int().nonnegative(),
  resourceRevision: z.int().nonnegative(),
});
const runtimeEpoch = z.string().min(1);
const observedAccount = { account: providerAccount, runtimeEpoch };
const telegramUser = z
  .string()
  .regex(/^[1-9][0-9]{0,18}$/u)
  .refine((id) => id.length < 19 || id <= '9223372036854775807');
const maxId = z.string().regex(/^-?[1-9][0-9]{0,21}$/u);
const phoneJid = z.string().regex(/^[0-9]+@s\.whatsapp\.net$/u);
const lidJid = z.string().regex(/^[0-9]+@lid$/u);
const directIdentity = z.discriminatedUnion('provider', [
  z.strictObject({ provider: z.literal('telegram'), peerId: telegramUser }),
  z.strictObject({ provider: z.literal('max'), chatId: maxId, peerId: maxId }),
  z.strictObject({
    provider: z.literal('whatsapp'),
    jid: z.union([phoneJid, lidJid]),
    association: z
      .strictObject({
        ...observedAccount,
        pn: phoneJid,
        lid: lidJid,
        pnForLid: phoneJid,
        lidForPn: lidJid,
      })
      .optional(),
  }),
]);
const foundObservation = z.strictObject({
  status: z.literal('found'),
  kind: z.literal('direct'),
  ...observedAccount,
  identity: directIdentity,
});
export type ResolveObservation = ConversationResolveRefusal | CanonicalDirectIdentity;

function hasWhatsAppProof(
  identity: Extract<z.infer<typeof directIdentity>, { provider: 'whatsapp' }>,
  input: ConversationResolveLookup,
): boolean {
  const { jid, association } = identity;
  if (input.address.kind !== 'phone') return false;
  const pn = input.address.value.slice(1) + '@s.whatsapp.net';
  if (!association) return jid === pn;
  return (
    isDeepStrictEqual(association.account, input.account) &&
    association.runtimeEpoch === input.runtimeEpoch &&
    association.pn === pn &&
    association.pnForLid === association.pn &&
    association.lidForPn === association.lid &&
    (jid === association.pn || jid === association.lid)
  );
}

function whatsappIdentity(
  identity: Extract<z.infer<typeof directIdentity>, { provider: 'whatsapp' }>,
  input: ConversationResolveLookup,
): ResolveObservation {
  return hasWhatsAppProof(identity, input)
    ? {
        provider: identity.provider,
        conversationId: identity.jid,
        peerId: identity.jid,
        phone: input.address.value,
        ...(identity.association
          ? {
              alternateId:
                identity.jid === identity.association.lid
                  ? identity.association.pn
                  : identity.association.lid,
            }
          : {}),
      }
    : resolveRefused('resource_unavailable');
}

export function canonicalIdentity(
  reply: unknown,
  input: ConversationResolveLookup,
): ResolveObservation {
  const parsed = foundObservation.safeParse(reply);
  if (!parsed.success) return resolveRefused('resource_unavailable');
  const { account, runtimeEpoch, identity } = parsed.data;
  const { provider } = identity;
  if (
    !isDeepStrictEqual(account, input.account) ||
    runtimeEpoch !== input.runtimeEpoch ||
    provider !== account.provider
  )
    return resolveRefused('resource_unavailable');
  switch (identity.provider) {
    case 'telegram':
      return { provider, conversationId: identity.peerId, peerId: identity.peerId };
    case 'max':
      return identity.chatId === identity.peerId
        ? resolveRefused('resource_unavailable')
        : { provider, conversationId: identity.chatId, peerId: identity.peerId };
    case 'whatsapp':
      return whatsappIdentity(identity, input);
  }
}

export async function observeResolve(
  provider: ConversationResolveProvider,
  input: ConversationResolveLookup,
): Promise<ResolveObservation> {
  try {
    const reply = await provider.lookup(input);
    const status = providerReply.safeParse(reply);
    if (!status.success || status.data.status === 'unavailable')
      return resolveRefused('provider_unavailable');
    return status.data.status === 'found'
      ? canonicalIdentity(reply, input)
      : resolveRefused('resource_unavailable');
  } catch {
    return resolveRefused('provider_unavailable');
  }
}
