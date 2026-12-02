import { effectiveDirectVoiceBytes, type ProviderMediaByteLimit } from './provider-media-limits.js';
export type Provider = 'telegram' | 'whatsapp' | 'max';
export type CapabilitySupport = boolean | null;
export type CapabilityDirection = 'incoming' | 'outgoing' | 'not_applicable';
export type CapabilityChatKind = 'direct' | 'group' | 'channel' | 'unknown' | 'not_applicable';
export interface CapabilityContext {
  readonly operation: string;
  readonly direction: CapabilityDirection;
  readonly chatKind: CapabilityChatKind;
}
export interface ServerBoundAccount {
  readonly tenantId: string;
  readonly accountId: string;
  readonly provider: Provider;
  readonly companyId: string;
  readonly connectorId: string;
  readonly resourceRevision: number;
  readonly nativeAccountId: string;
  readonly accountGeneration: number;
  readonly configVersion: number;
  readonly enabled: boolean;
  readonly connected: boolean;
  readonly profile: string;
  readonly privateCredentialRef: string;
}
export type RawCapabilityMap = Readonly<Record<string, CapabilitySupport | undefined>>;
export interface CapabilityObservation {
  readonly maxDocumentBytes?: number | null;
  readonly maxTextCharacters?: number | null;
  readonly allowedMimeTypes?: readonly string[] | null;
  readonly flags: RawCapabilityMap;
  readonly incoming?: RawCapabilityMap;
  readonly outgoing?: RawCapabilityMap;
}
export interface Preservation {
  readonly support: CapabilitySupport;
  readonly obligationIds: readonly string[];
}
export interface CapabilityFact extends CapabilityContext {
  readonly readiness: 'unknown';
  readonly reason: 'not_observed';
  readonly support: CapabilitySupport;
  readonly advertisedSupport: CapabilitySupport;
  readonly preservationSupport: CapabilitySupport;
  readonly provenance: 'advertised' | 'legacy_profile' | 'source_preservation' | 'unknown';
  readonly presence: 'explicit' | 'absent' | 'legacy' | 'unobserved';
  readonly obligationIds: readonly string[];
}
export interface ObservedField {
  readonly support: CapabilitySupport;
  readonly presence: 'explicit' | 'absent' | 'legacy';
}
export interface CapabilityReadEnvelope {
  readonly provider: Provider;
  readonly accountId: string;
  readonly companyId: string;
  readonly profile: string;
  readonly payload: unknown;
}
export interface CapabilityReadMetadata {
  readonly httpStatus?: number;
  readonly connectorSelectionVersion?: number;
  readonly reason?:
    | 'provider_not_configured'
    | 'provider_unavailable'
    | 'timeout'
    | 'cancelled'
    | 'invalid_response';
}
export type CapabilityReadResult = CapabilityReadMetadata &
  (
    | { readonly status: 'observed'; readonly envelope: CapabilityReadEnvelope }
    | { readonly status: 'unavailable' | 'invalid_observation' | 'cancelled' }
  );
/** Fixed read seam; real private transport and owning registry are later bridges. */
export abstract class ProviderCapabilityTransport {
  abstract readCapabilities(
    binding: ServerBoundAccount,
    signal: AbortSignal,
  ): Promise<CapabilityReadResult>;
}
/** Missing technical capabilities and every non-observed result mean unknown, never permission.
 * Observed support alone does not authorize lifecycle dispatch.
 */
export interface ProviderTechnicalCapabilities {
  readonly lifecycleStop: {
    readonly support: CapabilitySupport;
    readonly presence: 'explicit';
    readonly provenance: 'advertised';
  };
}
export type ProviderObservationResult = CapabilityReadMetadata &
  (
    | {
        readonly status: 'observed';
        readonly facts: readonly CapabilityFact[];
        readonly technicalCapabilities?: ProviderTechnicalCapabilities;
        readonly mediaLimits?: readonly ProviderMediaByteLimit[];
        readonly sendLimits?: Readonly<{
          maxTextCharacters: number | null;
          allowedMimeTypes: readonly string[] | null;
          provenance: 'advertised';
        }>;
      }
    | { readonly status: 'unavailable' | 'invalid_observation' | 'cancelled' }
  );
export abstract class ProviderPort {
  abstract readCapabilities(
    binding: ServerBoundAccount,
    signal: AbortSignal,
  ): Promise<ProviderObservationResult>;
}
const rawFields: Readonly<Record<string, string | undefined>> = {
  'auth.qr': 'qr_auth',
  'resolve.phone': 'resolve_phone',
  'resolve.username': 'resolve_username',
  'conversation.start_direct': 'start_conversation',
  'history.bounded_recovery': 'history',
  'receipt.delivered': 'delivery_receipts',
  'receipt.recipient_read': 'read_receipts',
  'avatar.read': 'avatars',
  'community.hierarchy': 'group_hierarchy',
  'story.image': 'stories',
  'story.text': 'stories',
  'story.video': 'stories',
  'story.audio': 'stories',
  'story.publish': 'stories',
};
const mediaFields: Readonly<Record<string, string | undefined>> = {
  'message.text': 'text',
  'message.document': 'document',
  'message.voice': 'voice',
  'message.image': 'image',
  'message.video': 'video',
  'message.audio': 'audio',
  'message.sticker': 'sticker',
  'message.contacts': 'contacts',
  'message.location_static': 'location',
  'message.poll': 'poll',
};
export function isReviewedLegacyProfile(binding: ServerBoundAccount): boolean {
  return (
    binding.provider !== 'max' &&
    binding.profile === 'v3:c5148946340d06c9549ea3a539daab723c88fad5:' + binding.provider
  );
}
function explicitField(flags: RawCapabilityMap, key: string): ObservedField {
  const value = flags[key];
  return value === undefined
    ? { support: null, presence: 'absent' }
    : { support: value, presence: 'explicit' };
}
function legacyField(
  observation: CapabilityObservation,
  context: CapabilityContext,
  reviewed: boolean,
): ObservedField {
  if (!reviewed || context.direction !== 'outgoing' || context.chatKind !== 'direct')
    return { support: null, presence: 'absent' };
  if (context.operation === 'message.text') return { support: true, presence: 'legacy' };
  const fields: Readonly<Record<string, string | undefined>> = {
    'message.document': 'documents',
    'message.voice': 'voice_messages',
  };
  const key = fields[context.operation];
  if (!key) return { support: null, presence: 'absent' };
  const field = explicitField(observation.flags, key);
  return field.presence === 'absent' ? field : { ...field, presence: 'legacy' };
}
export function observeCapability(
  observation: CapabilityObservation,
  context: CapabilityContext,
  reviewed: boolean,
): ObservedField {
  const media = mediaFields[context.operation];
  if (media) {
    if (context.direction === 'not_applicable') return { support: null, presence: 'absent' };
    const map = observation[context.direction];
    return map ? explicitField(map, media) : legacyField(observation, context, reviewed);
  }
  const field = rawFields[context.operation];
  return field ? explicitField(observation.flags, field) : { support: null, presence: 'absent' };
}
export function normalizeCapability(input: {
  readonly context: CapabilityContext;
  readonly observation: CapabilityObservation;
  readonly preservation: Preservation;
  readonly reviewedProfile: boolean;
}): CapabilityFact {
  const observed = observeCapability(input.observation, input.context, input.reviewedProfile);
  const preserved = input.preservation.support;
  const support =
    preserved === null ? null : observed.support === true ? preserved : observed.support;
  const provenance =
    preserved === false && observed.support === true
      ? 'source_preservation'
      : observed.presence === 'legacy'
        ? 'legacy_profile'
        : observed.presence === 'explicit'
          ? 'advertised'
          : 'unknown';
  return Object.freeze({
    ...input.context,
    readiness: 'unknown',
    reason: 'not_observed',
    support,
    advertisedSupport: observed.support,
    preservationSupport: preserved,
    provenance,
    presence: observed.presence,
    obligationIds: Object.freeze([...input.preservation.obligationIds]),
  });
}

export type ScopedOutboundChatKind = Extract<CapabilityChatKind, 'direct' | 'group' | 'channel'>;
export type ObservedProviderCapabilities = Extract<
  ProviderObservationResult,
  { status: 'observed' }
>;
type OutboundMediaOperation = ProviderMediaByteLimit['operation'];

export function scopedOutboundSupport(
  observation: ObservedProviderCapabilities | undefined,
  operation: 'message.text' | OutboundMediaOperation,
  chatKind: ScopedOutboundChatKind,
): CapabilitySupport {
  const matching = observation?.facts.filter(
    (fact) =>
      fact.operation === operation && fact.direction === 'outgoing' && fact.chatKind === chatKind,
  );
  return matching?.length === 1 ? (matching[0]?.support ?? null) : null;
}

export function effectiveOutboundCodePoints(
  observation: ObservedProviderCapabilities | undefined,
): number | null {
  const providerLimit = observation?.sendLimits?.maxTextCharacters;
  // The outgoing command counts Unicode code points and also caps input at 65,536.
  return providerLimit !== undefined &&
    providerLimit !== null &&
    Number.isSafeInteger(providerLimit) &&
    providerLimit >= 0
    ? Math.min(65_536, providerLimit)
    : null;
}

function hasPositiveMediaBytes(
  limit: ProviderMediaByteLimit | undefined,
): limit is ProviderMediaByteLimit & Readonly<{ bytes: number }> {
  const bytes = limit?.bytes;
  return bytes !== undefined && bytes !== null && Number.isSafeInteger(bytes) && bytes > 0;
}

export function effectiveOutboundMediaBytes(
  observation: ObservedProviderCapabilities | undefined,
  operation: OutboundMediaOperation,
  direction: CapabilityDirection,
  binding: ServerBoundAccount,
): number | null {
  const matching = observation?.mediaLimits?.filter(
    (limit) => limit.operation === operation && limit.direction === direction,
  );
  const limit = matching?.length === 1 ? matching[0] : undefined;
  if (direction !== 'outgoing' || !hasPositiveMediaBytes(limit)) return null;
  if (operation === 'message.document')
    return limit.provenance === 'advertised' && limit.source === 'max_document_bytes'
      ? Math.min(50 * 1024 * 1024, limit.bytes)
      : null;
  return effectiveDirectVoiceBytes(binding, limit);
}
