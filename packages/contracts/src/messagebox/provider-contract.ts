import { z } from 'zod';
import {
  MessageBoxAccountGeneration,
  MessageBoxConfigVersion,
  MessageBoxTimestamp,
  MessageBoxUuid,
} from './ids.js';
import {
  MessageBoxProvider,
  MessageBoxCapabilityOperation,
  MessageBoxCapabilityDirection,
  MessageBoxCapabilityChatKind,
  MessageBoxCapabilitySupport,
  MessageBoxCapabilityReadiness,
  MessageBoxCapabilityReadinessReason,
  MessageBoxCapabilityProvenance,
} from './capabilities.js';

export const MessageBoxCapabilityFact = z.strictObject({
  operation: MessageBoxCapabilityOperation,
  direction: MessageBoxCapabilityDirection,
  chatKind: MessageBoxCapabilityChatKind,
  support: MessageBoxCapabilitySupport,
  advertisedSupport: MessageBoxCapabilitySupport,
  preservationSupport: MessageBoxCapabilitySupport,
  readiness: MessageBoxCapabilityReadiness,
  reason: MessageBoxCapabilityReadinessReason.optional(),
  provenance: MessageBoxCapabilityProvenance,
  presence: z.enum(['explicit', 'absent', 'legacy', 'unobserved']),
  obligationIds: z.array(z.string().regex(/^CAP-\d{3}$/)),
});
export type MessageBoxCapabilityFact = z.infer<typeof MessageBoxCapabilityFact>;

export const MessageBoxProviderCapabilitiesResponse = z.strictObject({
  schemaVersion: z.literal(1),
  accountId: MessageBoxUuid,
  provider: MessageBoxProvider,
  accountGeneration: MessageBoxAccountGeneration,
  configVersion: MessageBoxConfigVersion,
  observedAt: MessageBoxTimestamp.optional(),
  resourceRevision: z.int().min(1).max(Number.MAX_SAFE_INTEGER).optional(),
  observation: z.enum(['observed', 'not_observed']).optional(),
  availability: z
    .enum([
      'observed',
      'unbound',
      'disabled',
      'disconnected',
      'unknown',
      'provider_unavailable',
      'invalid_observation',
    ])
    .optional(),
  diagnostic: z
    .strictObject({
      level: z.enum(['info', 'warning']),
      operation: z.literal('capabilities.read'),
      direction: z.literal('not_applicable'),
      outcome: z.enum(['observed', 'unavailable']),
      code: z.enum([
        'CAPABILITIES_OBSERVED',
        'ACCOUNT_UNBOUND',
        'ACCOUNT_DISABLED',
        'ACCOUNT_DISCONNECTED',
        'ACCOUNT_OBSERVATION_UNKNOWN',
        'PROVIDER_NOT_CONFIGURED',
        'PROVIDER_UNAVAILABLE',
        'INVALID_PROVIDER_OBSERVATION',
      ]),
      httpStatus: z.int().min(100).max(599).optional(),
    })
    .optional(),
  facts: z.array(MessageBoxCapabilityFact),
});
export type MessageBoxProviderCapabilitiesResponse = z.infer<
  typeof MessageBoxProviderCapabilitiesResponse
>;

const outboundPolicyState = {
  support: MessageBoxCapabilitySupport,
  readiness: MessageBoxCapabilityReadiness,
};
const maxCodePoints = z.int().nonnegative().max(65_536);
const outboundTextPolicy = z
  .strictObject({ ...outboundPolicyState, maxCodePoints: maxCodePoints.nullable() })
  .refine(
    (value) =>
      value.readiness !== 'ready' ||
      (value.support === true && value.maxCodePoints !== null && value.maxCodePoints > 0),
  );
const outboundDocumentMime = z.enum([
  'application/octet-stream',
  'application/pdf',
  'image/jpeg',
  'image/png',
  'text/plain',
]);
function outboundMediaPolicy<Mime extends z.ZodType>(mime: Mime, maximumBytes: number) {
  return z
    .strictObject({
      ...outboundPolicyState,
      maxBytes: z.int().positive().max(maximumBytes).nullable(),
      allowedMimeTypes: z.array(mime).readonly().nullable(),
    })
    .refine(
      (value) =>
        value.readiness !== 'ready' ||
        (value.support === true &&
          value.maxBytes !== null &&
          (value.allowedMimeTypes?.length ?? 0) > 0),
    );
}
export const MessageBoxScopedOutboundPolicyResponse = z.strictObject({
  schemaVersion: z.literal(1),
  direction: z.literal('outgoing'),
  chatKind: MessageBoxCapabilityChatKind.extract(['direct', 'group', 'channel']),
  text: outboundTextPolicy,
  document: outboundMediaPolicy(outboundDocumentMime, 50 * 1024 * 1024),
  voice: outboundMediaPolicy(z.literal('audio/ogg'), 20 * 1024 * 1024),
});
export type MessageBoxScopedOutboundPolicyResponse = z.infer<
  typeof MessageBoxScopedOutboundPolicyResponse
>;
