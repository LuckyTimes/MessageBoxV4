import { z } from 'zod';
import { MessageBoxCapabilityReadiness, MessageBoxCapabilitySupport } from './capabilities.js';
import { MessageBoxUuid } from './ids.js';

export const MessageBoxCallAction = z.enum([
  'prepare',
  'claim',
  'resume',
  'start',
  'answer',
  'reject',
  'mute',
  'hangup',
  'renew',
  'cancel',
  'reconcile',
]);
export const MessageBoxCallContext = z.strictObject({
  subject_id: MessageBoxUuid,
  conversation_id: MessageBoxUuid,
  account_id: MessageBoxUuid,
  session_id: MessageBoxUuid,
  client_instance_id: MessageBoxUuid,
  expected_assignment_version: z.number().int().nonnegative(),
  dialog_generation: z.number().int().nonnegative(),
  consent_id: MessageBoxUuid.optional(),
  consent_version: z.number().int().nonnegative().optional(),
});
export const MessageBoxCallControlRequest = MessageBoxCallContext.extend({
  action: MessageBoxCallAction,
  direction: z.enum(['incoming', 'outgoing']).default('outgoing'),
  call_id: MessageBoxUuid.optional(),
  expected_revision: z.number().int().nonnegative(),
  idempotency_key: z.string().min(1).max(128),
  muted: z.boolean().default(false),
}).refine((value) =>
  value.action === 'prepare' ? value.call_id === undefined : value.call_id !== undefined,
);
export const MessageBoxCallListRequest = z.strictObject({
  contexts: z
    .array(
      MessageBoxCallContext.extend({
        include_directional_availability: z.boolean().optional(),
        include_call_views: z.boolean().optional(),
      }),
    )
    .min(1)
    .max(4),
});
export type MessageBoxCallListRequest = z.infer<typeof MessageBoxCallListRequest>;
export type MessageBoxCallControlRequest = z.infer<typeof MessageBoxCallControlRequest>;
export const MessageBoxCallResponse = z.strictObject({
  id: MessageBoxUuid,
  account_id: MessageBoxUuid,
  subject_id: MessageBoxUuid,
  conversation_id: MessageBoxUuid,
  provider: z.enum(['telegram', 'whatsapp', 'max']),
  direction: z.enum(['incoming', 'outgoing']),
  state: z.enum(['prepared', 'ringing', 'connecting', 'active', 'unknown', 'ended', 'failed']),
  revision: z.number().int().positive(),
  lease_generation: z.number().int().positive(),
  lease_expires_at: z.iso.datetime(),
  muted: z.boolean(),
  controls_available: z.boolean(),
  recovery: z.enum(['explicit_resume', 'reconcile', 'none']),
});
export type MessageBoxCallResponse = z.infer<typeof MessageBoxCallResponse>;
const callDirectionAvailability = z
  .strictObject({
    support: MessageBoxCapabilitySupport,
    readiness: MessageBoxCapabilityReadiness.extract(['ready', 'unavailable']),
    can_acquire: z.boolean(),
    reason: z
      .enum(['unsupported', 'unknown', 'unavailable', 'busy', 'no_incoming_call'])
      .nullable(),
  })
  .refine(
    ({ support, readiness, can_acquire: canAcquire, reason }) =>
      canAcquire === (reason === null) &&
      (!canAcquire || (support === true && readiness === 'ready')),
  );
export const MessageBoxCallDirectionalAvailability = z.strictObject({
  incoming: callDirectionAvailability,
  outgoing: callDirectionAvailability,
});
export type MessageBoxCallDirectionalAvailability = z.infer<
  typeof MessageBoxCallDirectionalAvailability
>;
const callView = MessageBoxCallResponse.pick({
  provider: true,
  direction: true,
  state: true,
}).extend({
  id: MessageBoxUuid.nullable(),
  can_claim: z.boolean(),
  mine: z.boolean(),
});
export const MessageBoxCallListResponse = z.strictObject({
  accounts: z
    .array(
      z.strictObject({
        account_id: MessageBoxUuid,
        calls: z.array(MessageBoxCallResponse).max(100),
        call_views: z.array(callView).max(100).optional(),
        directional_availability: MessageBoxCallDirectionalAvailability.optional(),
      }),
    )
    .max(4),
});
export type MessageBoxCallListResponse = z.infer<typeof MessageBoxCallListResponse>;
