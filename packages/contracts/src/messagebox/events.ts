import { z } from 'zod';
import {
  MessageBoxUuid,
  MessageBoxTimestamp,
  MessageBoxClientEpoch,
  MessageBoxCorrelationId,
} from './ids.js';

export const MessageBoxRealtimeEvent = z.strictObject({
  schemaVersion: z.literal(1),
  type: z.enum(['state_invalidated', 'access_revalidation_required', 'resync_required']),
  eventId: MessageBoxUuid,
  occurredAt: MessageBoxTimestamp,
});
export type MessageBoxRealtimeEvent = z.infer<typeof MessageBoxRealtimeEvent>;

const frameBase = {
  schemaVersion: z.literal(1),
  instanceId: MessageBoxUuid,
  generation: MessageBoxClientEpoch,
  requestNonce: z.string().min(1),
};

export const MessageBoxFrameEvent = z.discriminatedUnion('type', [
  z.strictObject({ ...frameBase, type: z.enum(['ready', 'expired', 'revoked']) }),
  z.strictObject({
    ...frameBase,
    type: z.literal('error'),
    errorCode: z.enum([
      'AUTHENTICATION_REQUIRED',
      'SESSION_UNAVAILABLE',
      'ACCESS_DENIED',
      'LAUNCH_UNAVAILABLE',
      'DEPENDENCY_UNAVAILABLE',
      'INTERNAL_ERROR',
      'PROTOCOL_INCOMPATIBLE',
    ]),
    correlationId: MessageBoxCorrelationId.optional(),
  }),
]);
export type MessageBoxFrameEvent = z.infer<typeof MessageBoxFrameEvent>;

export const MessageBoxRenewalRequest = z.strictObject({
  ...frameBase,
  type: z.literal('renewal_requested'),
  renewalSelector: z.string().min(1),
});
export type MessageBoxRenewalRequest = z.infer<typeof MessageBoxRenewalRequest>;
