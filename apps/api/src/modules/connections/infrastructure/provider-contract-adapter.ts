import { z } from 'zod';
import { providerMediaLimits } from '../domain/provider-media-limits.js';
import {
  MessageBoxCapabilityOperation,
  MessageBoxProvider,
  MessageBoxUuid,
  MessageBoxExternalId,
  MessageBoxAccountGeneration,
  MessageBoxConfigVersion,
  MessageBoxCapabilityDirection,
  MessageBoxCapabilityChatKind,
} from '@app/contracts';
import {
  ProviderPort,
  ProviderCapabilityTransport,
  normalizeCapability,
  isReviewedLegacyProfile,
  type ServerBoundAccount,
  type CapabilityContext,
  type CapabilitySupport,
  type CapabilityObservation,
  type CapabilityReadResult,
  type CapabilityReadEnvelope,
  type ProviderObservationResult,
  type ProviderTechnicalCapabilities,
} from '../domain/provider-contract.js';
import { preservationFor } from './provider-capabilities.matrix.js';

const support = z.boolean().nullable();
const directional = z.strictObject({
  text: support.optional(),
  document: support.optional(),
  voice: support.optional(),
  image: support.optional(),
  video: support.optional(),
  audio: support.optional(),
  sticker: support.optional(),
  contacts: support.optional(),
  location: support.optional(),
  poll: support.optional(),
});
const rawCapabilities = z.strictObject({
  qr_auth: support,
  resolve_phone: support,
  resolve_username: support,
  start_conversation: support,
  history: support,
  documents: support,
  delivery_receipts: support,
  read_receipts: support,
  max_document_bytes: z.int().nonnegative().nullable(),
  max_text_chars: z.int().nonnegative().nullable(),
  allowed_mime_types: z.array(z.string()).nullable(),
  voice_messages: support.optional(),
  incoming: directional.optional(),
  outgoing: directional.optional(),
  avatars: support.optional(),
  stories: support.optional(),
  group_metadata: support.optional(),
  group_hierarchy: support.optional(),
  lifecycle_stop: support.optional(),
});
const contextSchema = z.strictObject({
  operation: MessageBoxCapabilityOperation,
  direction: MessageBoxCapabilityDirection,
  chatKind: MessageBoxCapabilityChatKind,
});
const capabilityFlagFields = [
  'qr_auth',
  'resolve_phone',
  'resolve_username',
  'start_conversation',
  'history',
  'documents',
  'delivery_receipts',
  'read_receipts',
  'voice_messages',
  'avatars',
  'stories',
  'group_metadata',
  'group_hierarchy',
  'lifecycle_stop',
] as const;
export function parseObservation(value: unknown): CapabilityObservation | undefined {
  const parsed = rawCapabilities.safeParse(value);
  if (!parsed.success) return undefined;
  const flags: Record<string, CapabilitySupport | undefined> = {};
  for (const key of capabilityFlagFields) {
    if (Object.hasOwn(parsed.data, key)) flags[key] = parsed.data[key];
  }
  return {
    flags: Object.freeze(flags),
    maxDocumentBytes: parsed.data.max_document_bytes,
    maxTextCharacters: parsed.data.max_text_chars,
    allowedMimeTypes: parsed.data.allowed_mime_types,
    incoming: parsed.data.incoming,
    outgoing: parsed.data.outgoing,
  };
}
function technicalCapabilities(observation: CapabilityObservation): {
  readonly technicalCapabilities?: ProviderTechnicalCapabilities;
} {
  const support = observation.flags['lifecycle_stop'];
  return support === undefined
    ? {}
    : {
        technicalCapabilities: Object.freeze({
          lifecycleStop: Object.freeze({ support, presence: 'explicit', provenance: 'advertised' }),
        }),
      };
}
function outboundLimits(observation: CapabilityObservation) {
  return Object.freeze({
    maxTextCharacters: observation.maxTextCharacters ?? null,
    allowedMimeTypes:
      observation.allowedMimeTypes === undefined || observation.allowedMimeTypes === null
        ? null
        : Object.freeze([...observation.allowedMimeTypes]),
    provenance: 'advertised' as const,
  });
}
function isCancelled(signal: AbortSignal): boolean {
  return signal.aborted;
}
const bindingSchema = z.strictObject({
  tenantId: MessageBoxUuid,
  accountId: MessageBoxUuid,
  provider: MessageBoxProvider,
  companyId: MessageBoxExternalId,
  connectorId: MessageBoxExternalId,
  resourceRevision: z.int().min(1).max(Number.MAX_SAFE_INTEGER),
  nativeAccountId: MessageBoxExternalId,
  accountGeneration: MessageBoxAccountGeneration,
  configVersion: MessageBoxConfigVersion,
  enabled: z.boolean(),
  connected: z.boolean(),
  profile: z.string().min(1),
  privateCredentialRef: z.string().min(1),
});
export function parseServerBinding(value: unknown): ServerBoundAccount | undefined {
  const parsed = bindingSchema.safeParse(value);
  return parsed.success ? Object.freeze(parsed.data) : undefined;
}
function matchingEnvelope(binding: ServerBoundAccount, envelope: CapabilityReadEnvelope): boolean {
  return (
    envelope.accountId === binding.accountId &&
    envelope.provider === binding.provider &&
    envelope.companyId === binding.companyId &&
    envelope.profile === binding.profile
  );
}
function prepareRead(
  binding: ServerBoundAccount,
  contexts: readonly CapabilityContext[],
):
  | {
      readonly binding: ServerBoundAccount;
      readonly contexts: readonly CapabilityContext[];
    }
  | undefined {
  const snapshot = parseServerBinding(binding);
  const parsed = z.array(contextSchema).safeParse(contexts);
  if (!snapshot || !parsed.success) return undefined;
  return { binding: snapshot, contexts: parsed.data };
}
/** No production registration: consumers must provide a trusted fixed transport. */
export class ProviderContractAdapter extends ProviderPort {
  constructor(
    private readonly transport: ProviderCapabilityTransport,
    private readonly contexts: readonly CapabilityContext[],
  ) {
    super();
  }
  override async readCapabilities(
    binding: ServerBoundAccount,
    signal: AbortSignal,
  ): Promise<ProviderObservationResult> {
    if (isCancelled(signal)) return { status: 'cancelled' };
    const request = prepareRead(binding, this.contexts);
    if (!request) return { status: 'invalid_observation' };
    const snapshot = request.binding;
    if (!snapshot.enabled || !snapshot.connected) return { status: 'unavailable' };
    const response = await this.readTransport(snapshot, signal);
    if (isCancelled(signal)) return { status: 'cancelled' };
    if (response.status !== 'observed') return response;
    const metadata = response.httpStatus === undefined ? {} : { httpStatus: response.httpStatus };
    if (!matchingEnvelope(snapshot, response.envelope))
      return { status: 'invalid_observation', ...metadata };
    const observation = parseObservation(response.envelope.payload);
    if (!observation) return { status: 'invalid_observation', ...metadata };
    const facts = request.contexts.map((context) =>
      normalizeCapability({
        context,
        observation,
        preservation: preservationFor(snapshot.provider, context),
        reviewedProfile: isReviewedLegacyProfile(snapshot),
      }),
    );
    return {
      status: 'observed',
      facts: Object.freeze(facts),
      mediaLimits: providerMediaLimits(snapshot, observation),
      sendLimits: outboundLimits(observation),
      ...metadata,
      ...technicalCapabilities(observation),
    };
  }
  private async readTransport(
    binding: ServerBoundAccount,
    signal: AbortSignal,
  ): Promise<CapabilityReadResult> {
    try {
      return await this.transport.readCapabilities(binding, signal);
    } catch {
      return { status: 'unavailable' };
    }
  }
}
