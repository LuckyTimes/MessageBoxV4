import { z } from 'zod';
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
  contexts: z.array(MessageBoxCallContext).min(1).max(4),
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
export const MessageBoxCallListResponse = z.strictObject({
  accounts: z
    .array(
      z.strictObject({
        account_id: MessageBoxUuid,
        calls: z.array(MessageBoxCallResponse).max(100),
      }),
    )
    .max(4),
});
export type MessageBoxCallListResponse = z.infer<typeof MessageBoxCallListResponse>;
