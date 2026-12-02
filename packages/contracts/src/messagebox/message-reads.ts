import { z } from 'zod';
import {
  MessageBoxUuid,
  MessageBoxAssignmentVersion,
  MessageBoxDialogGeneration,
  MessageBoxTimestamp,
} from './ids.js';

export const MessageBoxMarkReadRequest = z.strictObject({
  session_id: MessageBoxUuid,
  dialog_generation: MessageBoxDialogGeneration,
  expected_assignment_version: MessageBoxAssignmentVersion,
  message_ids: z
    .array(MessageBoxUuid)
    .min(1)
    .max(100)
    .refine((ids) => new Set(ids).size === ids.length, 'Message IDs must be unique'),
});
export type MessageBoxMarkReadRequest = z.infer<typeof MessageBoxMarkReadRequest>;

export const MessageBoxMarkReadResponse = z.strictObject({
  subject_id: MessageBoxUuid,
  session_id: MessageBoxUuid,
  accepted_message_ids: z.array(MessageBoxUuid).max(100),
  unread_count: z.int().nonnegative(),
});
export type MessageBoxMarkReadResponse = z.infer<typeof MessageBoxMarkReadResponse>;

export const MessageBoxProviderReadReceipt = z
  .strictObject({
    state: z.literal('read'),
    observed_at: MessageBoxTimestamp,
  })
  .nullable();
export type MessageBoxProviderReadReceipt = z.infer<typeof MessageBoxProviderReadReceipt>;

const providerBoundaryCounter = z.int().nonnegative().max(Number.MAX_SAFE_INTEGER);
export const MessageBoxProviderBoundaryRequest = z.strictObject({
  command_id: MessageBoxUuid,
  operation: z.enum(['block', 'reopen']),
  expected_subject_version: providerBoundaryCounter,
  expected_dialog_generation: providerBoundaryCounter,
  expected_account_generation: providerBoundaryCounter,
  expected_epoch: providerBoundaryCounter,
});
export type MessageBoxProviderBoundaryRequest = z.infer<typeof MessageBoxProviderBoundaryRequest>;

export const MessageBoxProviderBoundaryResponse = z.strictObject({
  command_id: MessageBoxUuid,
  replayed: z.boolean(),
  applied: z.strictObject({ epoch: providerBoundaryCounter, blocked: z.boolean() }),
  current: z.strictObject({ epoch: providerBoundaryCounter, blocked: z.boolean() }),
});
export type MessageBoxProviderBoundaryResponse = z.infer<typeof MessageBoxProviderBoundaryResponse>;

export const MessageBoxPrivateProviderReadPath = '/api/v1/internal/provider-read-receipts';
const providerWireCounter = z
  .string()
  .regex(/^(0|[1-9][0-9]*)$/u)
  .refine((value) => Number.isSafeInteger(Number(value)));
const providerWirePeer = z
  .string()
  .regex(/^[1-9][0-9]{0,18}$/u)
  .refine((value) => value.length < 19 || value <= '9223372036854775807');
const providerWireIdentity = {
  version: z.literal(1),
  operation: z.literal('scope'),
  provider: z.literal('telegram'),
  receipt_kind: z.literal('recipient_read'),
  direction: z.literal('outbox'),
  peer_kind: z.literal('private_user'),
  peer_id: providerWirePeer,
  account_generation: providerWireCounter,
  event_id: z.string().regex(/^[\x20-\x7e]{1,256}$/u),
};
export const MessageBoxPrivateProviderReadRequest = z.union([
  z.strictObject(providerWireIdentity),
  z.strictObject({
    ...providerWireIdentity,
    operation: z.literal('receipt'),
    max_message_id: z.number().int().min(1).max(2147483647),
    route_epoch: providerWireCounter,
  }),
]);

export type MessageBoxPrivateProviderReadRequest = z.infer<
  typeof MessageBoxPrivateProviderReadRequest
>;
export const MessageBoxPrivateProviderReadResponse = z.union([
  z.strictObject({
    operation: z.literal('scope'),
    route_epoch: providerWireCounter,
    blocked: z.boolean(),
  }),
  z.strictObject({ operation: z.literal('receipt'), advanced: z.boolean() }),
]);
export type MessageBoxPrivateProviderReadResponse = z.infer<
  typeof MessageBoxPrivateProviderReadResponse
>;
