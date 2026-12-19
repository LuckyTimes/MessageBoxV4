import { z } from 'zod';
import { MessageBoxUuid } from './ids.js';

const opaque = z.string().regex(/^[A-Za-z0-9_-]{43}$/u);

export const MessageBoxRealtimeSubscribeRequest = z.strictObject({
  subject_id: MessageBoxUuid.nullable(),
  tab_proof: opaque.optional(),
});
export type MessageBoxRealtimeSubscribeRequest = z.infer<typeof MessageBoxRealtimeSubscribeRequest>;

export const MessageBoxRealtimeRefreshRequest = z.strictObject({
  subscription_proof: opaque,
  tab_proof: opaque.optional(),
});
export type MessageBoxRealtimeRefreshRequest = z.infer<typeof MessageBoxRealtimeRefreshRequest>;

export const MessageBoxRealtimeRecoveryRequest = MessageBoxRealtimeRefreshRequest.extend({
  cursor: z
    .string()
    .min(1)
    .max(512)
    .regex(/^[A-Za-z0-9_-]+$/u)
    .nullable(),
});
export type MessageBoxRealtimeRecoveryRequest = z.infer<typeof MessageBoxRealtimeRecoveryRequest>;

export const MessageBoxRealtimeRecoveryResponse = z.strictObject({
  recovery: z.literal('resync'),
});
export type MessageBoxRealtimeRecoveryResponse = z.infer<typeof MessageBoxRealtimeRecoveryResponse>;

export const MessageBoxRealtimeSubscriptionResponse = MessageBoxRealtimeRecoveryResponse.extend({
  subscription_proof: opaque,
  broker: z.strictObject({ ticket: opaque, expires_at: z.int().positive() }).optional(),
  channel: opaque,
  access_revision: opaque,
});
export type MessageBoxRealtimeSubscriptionResponse = z.infer<
  typeof MessageBoxRealtimeSubscriptionResponse
>;

export const MessageBoxRealtimeHint = z.strictObject({
  refresh: z.literal(true),
  access_revision: opaque,
});
export type MessageBoxRealtimeHint = z.infer<typeof MessageBoxRealtimeHint>;
