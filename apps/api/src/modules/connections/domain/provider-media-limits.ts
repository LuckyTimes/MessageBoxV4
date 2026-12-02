import type { CapabilityObservation, ServerBoundAccount } from './provider-contract.js';

const directVoiceLimits = {
  telegram: { bytes: 20 * 1024 * 1024, source: 'D08-r2:CAP-029:c514894' },
  whatsapp: { bytes: 16 * 1024 * 1024, source: 'D05-r3:WA-voice16MiB:c514894' },
  max: { bytes: 20 * 1024 * 1024, source: 'D08-r2:CAP-031:c514894' },
} as const;

type DirectVoiceLimit = (typeof directVoiceLimits)[keyof typeof directVoiceLimits];

export interface ProviderMediaByteLimit {
  readonly operation: 'message.document' | 'message.voice';
  readonly direction: 'outgoing';
  readonly bytes: number | null;
  readonly provenance: 'advertised' | 'source_preservation' | 'unknown';
  readonly source: 'max_document_bytes' | DirectVoiceLimit['source'] | null;
}

function reviewedDirectVoiceLimit(binding: ServerBoundAccount): DirectVoiceLimit | null {
  const { provider, profile } = binding;
  return profile === 'v3:c5148946340d06c9549ea3a539daab723c88fad5:' + provider
    ? directVoiceLimits[provider]
    : null;
}

export function providerMediaLimits(
  binding: ServerBoundAccount,
  observation: CapabilityObservation,
): readonly ProviderMediaByteLimit[] {
  const documentBytes = observation.maxDocumentBytes ?? null;
  const voice = reviewedDirectVoiceLimit(binding);
  return Object.freeze([
    Object.freeze({
      operation: 'message.document' as const,
      direction: 'outgoing' as const,
      bytes: documentBytes,
      provenance: documentBytes === null ? ('unknown' as const) : ('advertised' as const),
      source: documentBytes === null ? null : ('max_document_bytes' as const),
    }),
    Object.freeze({
      operation: 'message.voice' as const,
      direction: 'outgoing' as const,
      bytes: voice?.bytes ?? null,
      provenance: voice ? ('source_preservation' as const) : ('unknown' as const),
      source: voice?.source ?? null,
    }),
  ]);
}

export function effectiveDirectVoiceBytes(
  binding: ServerBoundAccount,
  limit: ProviderMediaByteLimit & Readonly<{ bytes: number }>,
): number | null {
  const reviewed = reviewedDirectVoiceLimit(binding);
  if (!reviewed || limit.provenance !== 'source_preservation' || limit.source !== reviewed.source)
    return null;
  return Math.min(reviewed.bytes, limit.bytes);
}
